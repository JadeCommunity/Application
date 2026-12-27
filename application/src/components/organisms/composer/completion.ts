import type { Mention } from "../../../sessions/mentions";
import type { Suggestion } from "../../molecules/suggestions";
import type { FileSearchOutcome, FoundFile, SlashCommand } from "jade-client";
import type { Accessor } from "nsh";

import { fileIcon, folderIcon, squareSlashIcon } from "@jade/icons";
import { announce, cleanup, computed, effect, keymap, platform, signal, untracked } from "nsh";
import { t } from "nsh/i18n";

import { findCommands, readCommandQuery } from "../../../sessions/commands";
import { formatCount } from "../../../sessions/format";
import { describeFile, findMentions, nameMention, readQuery } from "../../../sessions/mentions";

/** The files that the text of a composer names, and the search for others. */
export type ComposerFiles = {
	/** Those that the text can name. */
	mentions: readonly Mention[];
	writeMentions: (mentions: readonly Mention[]) => void;

	/** Looks for files by parts of their paths. A session that has no folder yet has none. */
	search?: (query: string) => Promise<FileSearchOutcome>;
};

/** How long a search waits before it asks again, while the host reads the folder. */
const READING_MILLISECONDS = 250;

type CompletionOptions = {
	text: Accessor<string>;
	files: Accessor<ComposerFiles | undefined>;

	/** The commands of the agent, which a message can begin with. */
	commands: Accessor<readonly SlashCommand[]>;

	/** Whether the keyboard writes in the field, and no input method composes a word. */
	isWriting: Accessor<boolean>;

	/** Puts a text in the place of a part of the draft, as if the person typed it. */
	replace: (start: number, end: number, text: string) => void;
};

/** What an item of the list stands for. */
type Hit = { file: FoundFile } | { command: SlashCommand };

type Hits = { hits: readonly Hit[]; total: number; isReading: boolean };

/** What a search found, for the word that it was for. */
type Found = Hits & { start: number; query: string };

type Word = { start: number; end: number; query: string; isCommand: boolean };

export type Completion = {
	/** Whether the list shows. */
	isOpen: Accessor<boolean>;

	items: Accessor<readonly Suggestion[]>;

	/** The one that Return takes. */
	marked: Accessor<string | undefined>;
	mark: (identifier: string) => void;

	/** What stands in the place of the items. */
	status: Accessor<string | undefined>;

	/** The caret is there now, or the end of a selection. Without a place something is selected. */
	moveCaret: (caret: number | undefined) => void;

	/** Takes an item, or the marked one. It says whether there was one. */
	take: (identifier?: string) => boolean;

	/** Takes the marked one as Return does, which sends a command that is there whole. */
	submit: () => boolean;

	/** What the list has, for screen readers. */
	label: Accessor<string>;

	/** Leaves the text as it is, and stays away until another word begins. */
	close: () => void;
};

/** Finds what the word at the caret can become: a file after an `@`, or a command after a slash that begins the message. */
export function createCompletion({ text, files, commands, isWriting, replace }: CompletionOptions): Completion {
	const caret = signal<number>();
	const found = signal<Found>();
	const chosen = signal<string>();

	/** Where the word begins whose list the person closed. */
	const closed = signal<number>();

	const word = computed(
		(): Word | undefined => {
			const place = caret();
			const { mentions = [], search } = files() ?? {};

			if (place === undefined || !isWriting()) return undefined;

			const command = commands().length > 0 ? readCommandQuery(text(), place) : undefined;

			if (command) return { ...command, isCommand: true };

			const read = search && readQuery(text(), place);

			// A name that is there already is no search.
			const isMention = findMentions(text(), mentions).some(({ start }) => start === read?.start);

			return isMention || !read ? undefined : { ...read, isCommand: false };
		},
		{ equals: (one, other) => one?.start === other?.start && one?.end === other?.end && one?.query === other?.query },
	);

	/** What looks for a word. It gives nothing when it could not look. */
	const searchFor = (current: Word | undefined): ((query: string) => Promise<Hits | undefined>) | undefined => {
		if (current?.isCommand)
			return (query) => {
				const { commands: hits, total } = findCommands(commands(), query);

				return Promise.resolve({ hits: hits.map((command) => ({ command })), total, isReading: false });
			};

		const search = files()?.search;

		return (
			search &&
			(async (query) => {
				const outcome = await search(query);

				// A host that is away says so elsewhere, and a list for it would only be in the way.
				if (outcome.kind === "failed") return undefined;

				const { files: hits, total, reading = false } = outcome.found;

				return { hits: hits.map((file) => ({ file })), total, isReading: reading };
			})
		);
	};

	const active = computed(() => (word()?.start === closed() ? undefined : word()));

	/** What was found for this word. While a key brings another search, the list keeps what it had. */
	const shown = computed(() => {
		const [current, held] = [active(), found()];

		return current && held?.start === current.start ? held : undefined;
	});

	const items = computed(() => shown()?.hits.map(describe) ?? []);
	const marked = computed(() => {
		const held = items().find(({ identifier }) => identifier === chosen());

		// A finger takes any of them, and nothing else does on a phone until its keyboard has arrows.
		return (held ?? (platform.desktop ? items().at(0) : undefined))?.identifier;
	});

	const status = computed(() => {
		const current = shown();

		if (!current || current.hits.length > 0) return undefined;

		if (current.isReading) return t("suggestions.reading");

		// The person went on to write after a word that is no file.
		if (current.query === "" || /\s/.test(current.query)) return undefined;

		// A message can begin with a path too, and no list stands in its way.
		return active()?.isCommand ? undefined : t("suggestions.none");
	});

	const isOpen = computed(() => items().length > 0 || status() !== undefined);

	effect(() => {
		const current = active();
		const search = untracked(() => searchFor(current));
		let isOver = false;
		let timer: ReturnType<typeof setTimeout> | undefined;

		cleanup(() => {
			isOver = true;
			clearTimeout(timer);
		});

		if (!current || !search) return;

		const { start, query } = current;

		const look = async () => {
			const result = await search(query.trim());

			if (isOver) return;

			chosen.set(undefined);
			found.set(result && { ...result, start, query });

			if (result?.isReading) timer = setTimeout(() => void look(), READING_MILLISECONDS);
		};

		void look();
	});

	// Another word that begins at the same place later has its list.
	effect(() => {
		if (closed() !== undefined && word()?.start !== closed()) queueMicrotask(() => closed.set(undefined));
	});

	// The caret is in the text, so screen readers hear of the list only from here.
	effect(() => {
		const current = shown();
		const first = current?.hits.at(0);
		const said = untracked(status);

		if (!first) {
			if (said) announce(said);

			return;
		}

		const { label } = describe(first);
		const total = current?.total ?? 1;

		announce(
			total === 1
				? t("suggestions.one", { first: label })
				: t("suggestions.several", { first: label, count: formatCount(total) }),
		);
	});

	const move = (step: number) => {
		const all = items();
		const index = all.findIndex(({ identifier }) => identifier === marked());
		const next = index === -1 ? all.at(step > 0 ? 0 : -1) : all.at((index + step) % all.length);

		if (!next) return;

		chosen.set(next.identifier);
		announce(next.label);
	};

	/** The name of a file in this text, which it can have from now on. */
	const mention = (file: FoundFile) => {
		const { mentions = [], writeMentions } = files() ?? {};
		const named = nameMention(file, mentions);

		if (!mentions.includes(named)) writeMentions?.([...mentions, named]);

		return named.text;
	};

	const take = (identifier = marked()) => {
		const current = active();
		const hit = shown()?.hits.find((each) => describe(each).identifier === identifier);

		if (!current || !hit) return false;

		const written = "command" in hit ? `/${hit.command.name}` : mention(hit.file);
		const isFollowed = /^\s/.test(text().slice(current.end));

		replace(current.start, current.end, isFollowed ? written : `${written} `);

		return true;
	};

	const submit = () => {
		const current = active();

		// Another Return would be of no use then.
		if (current?.isCommand && marked() === `/${current.query}`) {
			close();

			return false;
		}

		return take();
	};

	const close = () => closed.set(word()?.start);

	const hasItems = computed(() => items().length > 0);

	effect(() => {
		if (!hasItems()) return;

		cleanup(keymap.bind({ up: () => move(-1), down: () => move(1), tab: () => void take() }, { when: "always" }));
	});

	return {
		isOpen,
		items,
		marked,
		mark: (identifier) => chosen.set(identifier),
		status,
		moveCaret: (place) => caret.set(place),
		take,
		submit,
		label: () => t(active()?.isCommand ? "suggestions.commands" : "suggestions.files"),
		close,
	};
}

function describe(hit: Hit): Suggestion {
	return "command" in hit ? describeCommand(hit.command) : describeFound(hit.file);
}

function describeCommand({ name, description, inputHint }: SlashCommand): Suggestion {
	const written = `/${name}`;

	// A skill says what it is for in as many lines as it likes.
	const detail = description.replaceAll(/\s+/g, " ").trim();
	const called = inputHint ? `${written} ${inputHint}` : written;

	return {
		identifier: written,
		icon: squareSlashIcon,
		name: written,
		hint: inputHint,
		detail,
		label: detail === "" ? called : t("suggestions.command", { name: called, description: detail }),
	};
}

function describeFound(file: FoundFile): Suggestion {
	const { name, folder } = describeFile(file);
	const isFolder = file.kind === "folder";
	const place = folder === "" ? name : t("suggestions.file", { name, folder });
	const kind = isFolder ? t("suggestions.folder", { file: place }) : place;

	return {
		identifier: file.path,
		icon: isFolder ? folderIcon : fileIcon,
		name,
		detail: folder,
		isPath: true,
		note: file.changed ? t("suggestions.changed") : undefined,
		label: file.changed ? t("suggestions.changedFile", { file: kind }) : kind,
	};
}
