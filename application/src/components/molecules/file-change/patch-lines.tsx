import type { LineRange } from "../../../changes/comment-place";
import type { PatchSides, PatchSize } from "../../../changes/patch";
import type { Accessor, JSX } from "nsh";
import type { DiffLineRange, DiffRevealOptions, DiffViewRef } from "nsh/base";

import { Icon } from "@jade/components/icon";
import { plusIcon } from "@jade/icons";
import { cleanup, computed, effect, inputModality, platform, safeAreaInsets, signal, Text, untracked, View } from "nsh";
import { Button, DiffView } from "nsh/base";
import { t } from "nsh/i18n";

import { changeWidth } from "../step-details/change-size";
import { WideLines } from "../step-details/wide-lines";
import { patchLinesClasses } from "./classes";
import { createLinePicker } from "./line-picker";

/**
 * The most lines and characters of a change that is as high as its lines. NSH draws every one of them then, and only what
 * is in sight of a longer one, which scrolls by itself (`WHOLE` of `step-details/change.tsx`).
 */
const WHOLE = { lines: 100, characters: 25_000 };

/** The longest line that wraps, in characters. NSH draws all of a line at once. */
const LONGEST_WRAPPED_LINE = 10_000;

/** The size of the text, in points. */
const FONT_SIZE = platform.desktop ? 12 : 13;

/** How wide a digit is in the font of the lines, and the space before a number, in points. */
const NUMBER_WIDTH = FONT_SIZE * 0.602;
const NUMBER_SPACE = 11;

/** What stands in the lines would have their font. */
const NOTE_FONT = { fontFamily: "system-ui" };

type PlacedNote = { identifier: string; range: LineRange };

/** What stands under lines, such as the comments of the person, and what a press on the number of a line begins. */
export type LineNotes = {
	sides: Accessor<PatchSides>;

	/** Each under the last of its lines. */
	placed: Accessor<readonly PlacedNote[]>;

	/** Draws the one with that identifier. */
	draw: (identifier: string, onKeyboard: (isThere: boolean) => void) => JSX.Element;

	/** The lines that the person writes about now, which stand out. */
	marked: Accessor<LineRange | undefined>;

	/** One that has to come in sight. */
	pointed: Accessor<LineRange | undefined>;

	onBegin: (range: LineRange) => void;
};

type PatchLinesProperties = {
	/** The path of the file, which also names the language of its text. */
	path: string;
	patch: string;
	size: PatchSize;

	/** As in `FileChange`. */
	room?: number;
	isNarrow: boolean;

	/** What stands over the end of the page, in points. The lines end over it, so that a line in sight is in sight. */
	covered: number;

	/** The same object for as long as the lines show. */
	notes: LineNotes;
};

/** The lines of a patch, with a sign before each changed one, because its color alone does not say what it is to everyone. */
export function PatchLines(properties: PatchLinesProperties) {
	const { notes } = properties;
	const insets = safeAreaInsets();

	/** `DiffView` makes all of them again for another list, also the one that the person writes in. */
	const annotations = computed(
		() => notes.placed().map(({ identifier, range }) => ({ id: identifier, side: range.side, line: range.end })),
		{
			equals: (previous, next) =>
				previous.length === next.length &&
				next.every(({ id, side, line }, index) => {
					const before = previous[index];

					return before.id === id && before.side === side && before.line === line;
				}),
		},
	);

	const view = signal<DiffViewRef>();

	/** The keyboard came to the lines, whose keys scroll them, or to something under one. */
	const isReached = signal(false);
	const isInNote = signal(false);

	/** The lines that the pointer went over. A press tells of its line by itself, and the end of a drag does not. */
	let selected: DiffLineRange | null = null;

	const picker = createLinePicker({
		view,
		sides: notes.sides,
		isActive: () => isReached() && !isInNote(),
		onPick: (range) => notes.onBegin(range),
	});

	const begin = (range: LineRange) => {
		picker.end();
		notes.onBegin(range);
	};

	// The lines that a comment is about stand out while the person writes it.
	effect(() => {
		const marked = notes.marked() ?? picker.picked();

		selected = marked ?? null;
		view()?.setSelectedLines(marked ?? null);
	});

	const reveal = async (range: LineRange, options: Pick<DiffRevealOptions, "vertical" | "animated">) => {
		const element = view();
		const line = notes.sides()[range.side].at(range.end);
		const [file] = (await element?.files()) ?? [];

		if (line) element?.revealLine(range.side, line.number - 1, { path: file?.path, ...options });
	};

	// The field of a phone comes over the lines, with the keyboard under it.
	effect(() => {
		const marked = notes.marked();

		if (platform.desktop || !marked || !view() || properties.covered === 0) return;

		// The lines have their new height in the next layout.
		const timer = setTimeout(() => void reveal(marked, { vertical: "nearest", animated: true }), 50);

		cleanup(() => clearTimeout(timer));
	});

	// A long change makes what stands under a line only once that is near.
	effect(() => {
		const pointed = notes.pointed();

		if (pointed && view()) untracked(() => void reveal(pointed, { vertical: "center", animated: false }));
	});

	const fills = () => properties.room === undefined;
	const isLong = () => properties.size.lines > WHOLE.lines || properties.size.characters > WHOLE.characters;
	const isWide = computed(() => properties.size.longest > LONGEST_WRAPPED_LINE);
	const classes = () => patchLinesClasses({ fills: fills() });
	const label = () => t("changes.file.label", { path: properties.path });

	/** How wide the numbers of the lines before are, with the space at their left, in points. */
	const oldNumbers = () => properties.size.numberColumns * NUMBER_WIDTH + NUMBER_SPACE;

	const drawBegin = (range: DiffLineRange) => (
		<Button
			ref={(element) => {
				// It stands at the line that the keyboard chose, which has to be in sight.
				if (picker.picked()) queueMicrotask(() => element.reveal({ vertical: "nearest", animated: false }));
			}}
			testID="beginComment"
			focusable={false}
			accessibilityLabel={t(range.start === range.end ? "comments.begin" : "comments.beginSeveral")}
			class={classes().begin()}
			// It stands where the numbers would end if all of them were in sight.
			style={{ translate: [properties.isNarrow ? -oldNumbers() : 0, 0] }}
			onPress={() => begin(range)}
		>
			<Icon glyph={plusIcon} size={12} class={classes().beginIcon()} />
		</Button>
	);

	const drawLines = () => (
		<DiffView
			ref={(element) => view.set(element)}
			testID="patch"
			annotations={annotations()}
			renderAnnotation={({ id }) => (
				<View class={classes().note()}>{notes.draw(id, (isThere) => isInNote.set(isThere))}</View>
			)}
			renderAddAnnotation={platform.desktop && !notes.marked() ? drawBegin : undefined}
			// A number is too small for a finger, which presses the line itself.
			selectLineOnPress={!platform.desktop}
			onLineSelectionChange={({ range }) => (selected = range)}
			onLineNumberPress={({ line: { side, line } }) => {
				const isWithin = selected?.side === side && selected.start <= line && line <= selected.end;

				begin(isWithin && selected ? { ...selected } : { side, start: line, end: line });
			}}
			patch={properties.patch}
			language={properties.path}
			layout="unified"
			indicators="classic"
			styles={{ annotation: NOTE_FONT, side: properties.isNarrow ? { marginLeft: -oldNumbers() } : undefined }}
			softWrap={!isWide()}
			fontSize={FONT_SIZE}
			contentInset={fills() ? { bottom: properties.covered > 0 ? 0 : insets().bottom } : undefined}
			class={classes().lines()}
			style={{ maxHeight: isLong() ? properties.room : undefined }}
		/>
	);

	return (
		<View
			role="group"
			accessibilityLabel={label()}
			class={classes().base()}
			style={{ marginBottom: properties.covered }}
			onMouseUp={() => {
				// A press comes after this and tells of itself.
				if (selected && selected.start !== selected.end && !picker.picked() && !notes.marked()) begin({ ...selected });
			}}
			onFocusIn={() => isReached.set(inputModality() === "keyboard")}
			onFocusOut={() => isReached.set(false)}
		>
			<If when={isWide()} else={drawLines()}>
				<WideLines label={label()} fontSize={FONT_SIZE} width={(character) => changeWidth(properties.size, character)}>
					{drawLines()}
				</WideLines>
			</If>
			{/* The lines would cover the ring of their own view. */}
			<If when={isReached() && !isInNote()}>
				<View class={classes().ring()} style={{ pointerEvents: "none" }} />
				<If when={platform.desktop}>
					<View class={classes().keys()} style={{ pointerEvents: "none" }}>
						<Text class={classes().keysText()}>
							{t(picker.picked() ? "comments.keys.pick" : "comments.keys.begin")}
						</Text>
					</View>
				</If>
			</If>
		</View>
	);
}
