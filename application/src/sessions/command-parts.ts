/** Something that a command names: a program that it runs, or a file that one of them reads or changes. */
export type CommandPart = { kind: "program" | "file"; name: string };

/**
 * The longest command that is read, in characters. An agent decides the text, and the host lets it be 128 KiB, which would
 * hold the window up. The worst one of this length takes 5 ms.
 */
const LONGEST_COMMAND = 4000;

/** Opens the lines that a command holds for a program, as in "cat <<END". Three signs give it a text without any. */
const DOCUMENT = /(?<!<)<<(-?)[ \t]*(['"]?)([\w-]+)\2(?![^\s;&|<>()])/;

/**
 * The pieces of a command, one right after the other. The first place where none fits ends the reading: a quote that nothing
 * closes, another command whose output becomes a part of this one, or a condition of the shell.
 */
const PIECES = [
	/(?<space>[ \t]+|\\\n|(?<![^\s;&|()])#[^\n]*)/,
	/(?<stream>\d*[<>]&[\d-]+)/,
	/(?<redirection>&>>?|<<<|\d*(?:>>|>\||<>|<(?![<&])|>(?!&)))/,
	/(?<break>&&|\|\|?|;|&(?!>)|\n|\((?!\()|\))/,
	/(?<word>(?:'[^']*'|"(?:[^"\\$`]|\\[\s\S]|\$(?!\())*"|\\[^\n]|\$(?!\()|[^\s'"\\;&|()<>$`])+)/,
];

const PIECE = new RegExp(PIECES.map(({ source }) => source).join("|"), "gy");

const words = (text: string) => new Set(text.split(" "));

/** What stands before a program that it does not name: words of the shell, and programs that only run another one. */
const BEFORE_PROGRAM = words("if then elif else while until do { ! time command exec nohup timeout");

/** After these no program comes until the next command. */
const WITHOUT_PROGRAM = words("for fi done }");

/** Forms of the shell with a grammar of their own. */
const UNKNOWN = words("case select function coproc [[");

/** What the shell does by itself. None of them is a program, and most only show a text or go to a folder. */
const BUILT_IN = words(
	". : [ alias bg break cd continue declare dirs echo eval exit export false fg getopts hash jobs let local popd printf " +
		"pushd pwd read readonly return set shift shopt source test trap true type ulimit umask unalias unset wait",
);

/** Programs whose words are files, unless they are options. Any other could take the name of a file for something else. */
const TAKES_FILES = words("bat cat diff head less md5 nl open rm sed shasum stat tail touch wc");

const ASSIGNMENT = /^[A-Za-z_]\w*\+?=/;
const DURATION = /^\d+(?:\.\d+)?[smhd]?$/;
const PROGRAM = /^[A-Za-z0-9][\w.+-]*$/;

/** A path whose last part has a name and an extension that starts with a letter, so no "1.2" and no "s/a/b/". */
const FILE = /^[\w@.*~/+-]*[\w*]\.[A-Za-z][A-Za-z0-9]{0,9}$/;

/**
 * The programs that a command runs and the files that they get, in their order and each once. There are none when a part of
 * the command cannot be read for sure, because a wrong name is worse than no name.
 */
export function readCommandParts(command: string): readonly CommandPart[] {
	if (command.length > LONGEST_COMMAND) return [];

	const text = leaveDocumentsOut(command);
	const parts = new Map<string, CommandPart>();
	const add = (kind: CommandPart["kind"], name: string) => parts.set(`${kind}/${name}`, { kind, name });

	let length = 0;
	let depth = 0;
	let isRedirected = false;

	/** The program that takes the next words, or nothing before the start of one. */
	let program: string | undefined;

	for (const { 0: piece, groups = {} } of text.matchAll(PIECE)) {
		length += piece.length;

		if (groups.space || groups.stream) continue;

		if (groups.redirection) {
			isRedirected = true;
			continue;
		}

		if (groups.break) {
			// After a word it is the name of a function.
			if (piece === "(" && program !== undefined && !isRedirected) return [];

			if (piece === "(") depth += 1;

			if (piece === ")") depth -= 1;

			if (depth < 0) return [];

			program = undefined;
			isRedirected = false;
			continue;
		}

		// The word after a redirection is its file.
		if (isRedirected) {
			isRedirected = false;
			continue;
		}

		if (program !== undefined) {
			if (TAKES_FILES.has(program) && FILE.test(piece)) add("file", piece);

			continue;
		}

		if (ASSIGNMENT.test(piece) || BEFORE_PROGRAM.has(piece) || DURATION.test(piece)) continue;

		program = WITHOUT_PROGRAM.has(piece) ? "" : piece.slice(piece.lastIndexOf("/") + 1);

		if (program === "" || BUILT_IN.has(program)) continue;

		if (UNKNOWN.has(program) || !PROGRAM.test(program)) return [];

		add("program", program);
	}

	return length === text.length && depth === 0 ? [...parts.values()] : [];
}

/**
 * A command without the lines that it holds for its programs. It goes through them once, however an agent writes them. A
 * document without an end stays, and so does what follows it, because nobody can say what that is.
 */
function leaveDocumentsOut(command: string): string {
	const lines = command.split("\n");
	const kept: string[] = [];

	for (let index = 0; index < lines.length; index += 1) {
		const line = lines[index];
		const document = DOCUMENT.exec(line);

		if (!document) {
			kept.push(line);
			continue;
		}

		const [opening, dash, , name] = document;

		let end = index + 1;

		// Only after a dash can tabs stand before the end.
		while (end < lines.length && (dash ? lines[end].replace(/^\t+/, "") : lines[end]) !== name) end += 1;

		if (end === lines.length) return [...kept, ...lines.slice(index)].join("\n");

		kept.push(line.slice(0, document.index) + line.slice(document.index + opening.length));
		index = end;
	}

	return kept.join("\n");
}
