import type { Mention } from "../../../sessions/mentions";
import type { Suggestion } from "../../molecules/suggestions";
import type { FileSearchOutcome, FoundFile } from "jade-client";
import type { Accessor } from "nsh";

import { fileIcon, folderIcon } from "@jade/icons";
import { announce, cleanup, computed, effect, keymap, platform, signal, untracked } from "nsh";
import { t } from "nsh/i18n";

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

	/** Whether the keyboard writes in the field, and no input method composes a word. */
	isWriting: Accessor<boolean>;

	/** Puts a text in the place of a part of the draft, as if the person typed it. */
	replace: (start: number, end: number, text: string) => void;
};

/** What a search found, for the word that it was for. */
type Found = { start: number; query: string; files: readonly FoundFile[]; total: number; isReading: boolean };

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

	/** Leaves the text as it is, and stays away until another word begins. */
	close: () => void;
};

/** Finds what the word at the caret can become, while it begins with an `@`. */
export function createCompletion({ text, files, isWriting, replace }: CompletionOptions): Completion {
	const caret = signal<number>();
	const found = signal<Found>();
	const chosen = signal<string>();

	/** Where the word begins whose list the person closed. */
	const closed = signal<number>();

	const word = computed(
		() => {
			const place = caret();
			const { mentions = [], search } = files() ?? {};

			if (place === undefined || !search || !isWriting()) return undefined;

			const read = readQuery(text(), place);

			// A name that is there already is no search.
			const isMention = findMentions(text(), mentions).some(({ start }) => start === read?.start);

			return isMention ? undefined : read;
		},
		{ equals: (one, other) => one?.start === other?.start && one?.end === other?.end && one?.query === other?.query },
	);

	const active = computed(() => (word()?.start === closed() ? undefined : word()));

	/** What was found for this word. While a key brings another search, the list keeps what it had. */
	const shown = computed(() => {
		const [current, held] = [active(), found()];

		return current && held?.start === current.start ? held : undefined;
	});

	const items = computed(() => shown()?.files.map(describe) ?? []);
	const marked = computed(() => {
		const held = items().find(({ identifier }) => identifier === chosen());

		// A finger takes any of them, and nothing else does on a phone until its keyboard has arrows.
		return (held ?? (platform.desktop ? items().at(0) : undefined))?.identifier;
	});

	const status = computed(() => {
		const current = shown();

		if (!current || current.files.length > 0) return undefined;

		if (current.isReading) return t("suggestions.reading");

		// The person went on to write after a word that is no file.
		return current.query === "" || /\s/.test(current.query) ? undefined : t("suggestions.none");
	});

	const isOpen = computed(() => items().length > 0 || status() !== undefined);

	effect(() => {
		const current = active();
		const search = untracked(files)?.search;
		let isOver = false;
		let timer: ReturnType<typeof setTimeout> | undefined;

		cleanup(() => {
			isOver = true;
			clearTimeout(timer);
		});

		if (!current || !search) return;

		const { start, query } = current;

		const look = async () => {
			const outcome = await search(query.trim());

			if (isOver) return;

			// A host that is away says so elsewhere, and a list for it would only be in the way.
			const {
				files: hits,
				total,
				reading = false,
			} = outcome.kind === "done" ? outcome.found : { files: [], total: 0, reading: false };

			chosen.set(undefined);
			found.set(outcome.kind === "done" ? { start, query, files: hits, total, isReading: reading } : undefined);

			if (reading) timer = setTimeout(() => void look(), READING_MILLISECONDS);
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
		const first = current?.files.at(0);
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

	const take = (identifier = marked()) => {
		const current = active();
		const file = shown()?.files.find(({ path }) => path === identifier);
		const { mentions = [], writeMentions } = files() ?? {};

		if (!current || !file) return false;

		const mention = nameMention(file, mentions);
		const isFollowed = /^\s/.test(text().slice(current.end));

		if (!mentions.includes(mention)) writeMentions?.([...mentions, mention]);

		replace(current.start, current.end, isFollowed ? mention.text : `${mention.text} `);

		return true;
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
		close,
	};
}

function describe(file: FoundFile): Suggestion {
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
