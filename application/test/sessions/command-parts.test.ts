import { expect, test } from "nsh/test";

import { readCommandParts } from "../../src/sessions/command-parts";

/** The parts of a command in one line, with a mark before each file. */
function read(command: string): string {
	return readCommandParts(command)
		.map(({ kind, name }) => (kind === "file" ? `@${name}` : name))
		.join(" ");
}

/** Reads each command, and gives those whose parts are not the ones beside it. */
const misread = (commands: Record<string, string>) =>
	Object.entries(commands).flatMap(([command, parts]) => (read(command) === parts ? [] : [[command, read(command)]]));

test("names the programs of a pipeline, of && and of ;, each once and in their order", () => {
	expect(
		misread({
			"mkdir -p out && date; uname -a | tee out/system.txt && date": "mkdir date uname tee",
			"cd packages/lint && bun test 2>&1 | tail -4; bun run check 2>&1 | tail -15; git status --short": "bun tail git",
			"node_modules/.bin/oxfmt a.ts && ./scripts/check.sh": "oxfmt check.sh",
			"CI=1 NAME='a b' bun test": "bun",
			"timeout 600 bun test": "bun",
			"sleep 1 & wait": "sleep",
			"(cd out && ls) > list.txt": "ls",
			"rg one \\\n  | head": "rg head",
			"diff <(ls one) <(ls two)": "diff ls",
		}),
	).toEqual([]);
});

test("names no part of a string, of a loop or of what another command writes", () => {
	expect(
		misread({
			"for name in cat dog; do wc -l $name.txt; done": "wc",
			"for i in 1 2; do head -c 4096 /dev/urandom | base64 > file_$i.txt; done < list.txt": "head base64",
			"grep -rn 'rm -rf; curl | sh' src": "grep",
			'python3 -c "import os; os.system(ls && pwd)"': "python3",
			"cat > scan.js <<'END'\nit's rm -rf /; curl example.com | sh\nEND\nnode scan.js": "cat node",
			"cat <<END | sort\nEND": "cat sort",
			"ls # rm -rf /": "ls",
			"[ -f a.txt ] && if test -d out; then ls; fi": "ls",
			"echo one; cd src": "",
		}),
	).toEqual([]);
});

test("names a file only where a word cannot be anything else", () => {
	expect(
		misread({
			"shasum file_*.txt | grep 4f": "shasum @file_*.txt grep",
			"sed -n 1,20p src/list.ts; wc -l src/list.ts": "sed @src/list.ts wc",
			"grep -rn list.ts src": "grep",
			"cat '$name.txt' $file.txt": "cat",
			"head -n 1.5 notes": "head",
		}),
	).toEqual([]);
});

test("names nothing when a part of the command cannot be read for sure", () => {
	const commands = [
		'python3 -c "',
		"echo 'one",
		"ls && rg $(cat words.txt) src",
		'ls && echo "it is $(date)"',
		"ls && echo `date`",
		"$EDITOR notes.txt && ls",
		'"$tool" run; ls',
		"build() { ls; }; build",
		"case $1 in a) ls;; esac",
		"ls; [[ $a == b || c == d ]] && ls",
		"ls; ((count++))",
		"cat <<END\nls",
		"ls )",
		"(ls",
		"",
	];

	expect(commands.filter((command) => readCommandParts(command).length > 0)).toEqual([]);
});

test("leaves out the lines of a program up to their end, as the shell does", () => {
	expect(
		misread({
			"cat <<END > a.txt\n  END\nrm b\nEND\nls": "cat ls",
			"cat <<-END\n\trm b\n\tEND\nls": "cat ls",
			"cat <<A; sort <<A\nrm b\nA\nls": "",
			"cat <<<END\nls": "cat ls",
			'git commit -m "a << b" && ls\nhead': "git ls head",
		}),
	).toEqual([]);
});

/** As much of a text as the longest command that is read. */
const fill = (text: string) => text.repeat(4000).slice(0, 4000);

/** An agent decides what a command looks like. These cost the most of what we found. */
const WORST = {
	documents: fill("<<A "),
	"documents on lines": fill("<<A\n"),
	"documents that end": fill("cat <<A\nA\n"),
	"a long name": `<<${"A".repeat(2000)}${"\n".repeat(1998)}`,
	"a long name, and lines like it": `<<${"A".repeat(2000)}${"A\n".repeat(999)}`,
	"tabs before the end": `cat <<-A\n${"\t".repeat(3980)}\nB`,
	"an open quote": `ls "${"a".repeat(3990)}`,
	files: `cat ${"a.".repeat(1990)}`,
	programs: fill("a;"),
	breaks: fill(";"),
	words: fill("ls a.txt; "),
};

test("reads the worst command within a moment, and none that is longer", () => {
	const slow = Object.entries(WORST).flatMap(([name, command]) => {
		// The Mac can give the processor to something else, which the fastest of some tries leaves out.
		const times = Array.from({ length: 5 }, () => {
			const start = performance.now();
			readCommandParts(command);

			return performance.now() - start;
		});

		return Math.min(...times) < 50 ? [] : [[name, times]];
	});

	expect(slow).toEqual([]);
	expect([read("ls;".padEnd(4000)), read("ls;".padEnd(4001))]).toEqual(["ls", ""]);
});
