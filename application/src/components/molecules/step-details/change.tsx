import type { Diff } from "jade-client";
import type { JSX, ViewRef } from "nsh";

import { ScrollRegion } from "@jade/components/scroll-region";
import { computed, inputModality, signal, Text, View, windowSize } from "nsh";
import { DiffView } from "nsh/base";

import { changeWidth, measureChange } from "./change-size";
import { stepDetailsClasses } from "./classes";

/**
 * The most lines and characters, before and after, of a change that is as high as its lines. NSH draws every one of them
 * then, and the window stands still meanwhile: 0.2 s for this many lines, 1.2 s for 400, and 0.7 s for 100 lines of 1000
 * characters. A longer change draws only what is in sight, which takes 0.2 s however long it is.
 */
const WHOLE = { lines: 100, characters: 25_000 };

/**
 * The longest line that wraps, in characters. NSH draws all of a line at once, which takes 0.1 s for one of these. One of
 * 100,000 takes over 3 s, as in a file that a program wrote without line breaks.
 */
const LONGEST_WRAPPED_LINE = 10_000;

/**
 * The most height of the low box, in points, and the part of the window that it takes at most. In the smallest window all
 * of it then fits between the header and the composer.
 */
const BOX_HEIGHT = 384;
const BOX_PART = 0.55;

/** The size of the text, in points. */
const FONT_SIZE = 12;

/** How many characters measure the width of one, which is a part of a point. */
const MEASURED = "0".repeat(500);

type ChangeProperties = {
	/** The change, with the path of its file, which also names the language of its text. */
	change: Pick<Diff, "path" | "oldText" | "newText">;

	/** What the change is, for screen readers. */
	label: string;

	/** The path to show over it. */
	path?: string;

	/**
	 * The height of the view around it, in points, which shows all of the change and scrolls. A change that is too long to be
	 * drawn whole scrolls in as much. Without it, the change scrolls by itself in a low box.
	 */
	room?: number;

	/** The keyboard came to the lines in their low box, which something can cover. */
	onReach?: (box: ViewRef) => void;
};

/**
 * A change of a file, line by line. A long line wraps, so that nothing goes on past the edge unseen. One that is too long
 * for that is as wide as it is, in a region that scrolls sideways.
 */
export function Change(properties: ChangeProperties) {
	let box: ViewRef | undefined;

	/** The keyboard came to the lines, whose keys scroll them, or the view around them when they fit. */
	const isReached = signal(false);

	/** More lines are under the lower edge. */
	const goesOn = signal(false);

	const size = computed(() => measureChange(properties.change));
	const isLong = () => size().lines > WHOLE.lines || size().characters > WHOLE.characters;
	const isWide = computed(() => size().longest > LONGEST_WRAPPED_LINE);

	const classes = () => stepDetailsClasses();

	const maximumHeight = () => {
		if (properties.room === undefined) return Math.min(BOX_HEIGHT, BOX_PART * windowSize().height);

		return isLong() ? properties.room : undefined;
	};

	const drawLines = () => (
		<DiffView
			testID="change"
			oldValue={properties.change.oldText ?? ""}
			newValue={properties.change.newText}
			language={properties.change.path}
			layout="unified"
			// A sign before each changed line, because its color alone does not say what it is to everyone.
			indicators="classic"
			softWrap={!isWide()}
			fontSize={FONT_SIZE}
			style={{ maxHeight: maximumHeight() }}
			onScroll={({ offset, contentSize, size: shown }) => goesOn.set(contentSize.height - shown.height - offset.y >= 1)}
		/>
	);

	return (
		<>
			<If when={properties.path}>{(path) => <Text class={classes().path()}>{path()}</Text>}</If>
			<View
				ref={(element) => (box = element)}
				testID="changeBox"
				role="group"
				accessibilityLabel={properties.label}
				class={classes().box()}
				onFocusIn={() => {
					if (inputModality() !== "keyboard") return;

					isReached.set(true);

					if (!box) return;

					if (properties.room === undefined) return properties.onReach?.(box);

					// The last lines of one that scrolls would stay under the edge of the view around it.
					if (isLong()) box.reveal({ vertical: "nearest", animated: false });
				}}
				onFocusOut={() => isReached.set(false)}
			>
				<If when={isWide()} else={drawLines()}>
					<WideLines label={properties.label} width={(character) => changeWidth(size(), character)}>
						{drawLines()}
					</WideLines>
				</If>
				<If when={goesOn()}>
					<View testID="changeGoesOn" class={classes().fade()} style={{ pointerEvents: "none" }} />
				</If>
				{/* The lines would cover the ring of their own view. */}
				<If when={isReached()}>
					<View testID="changeRing" class={classes().ring()} style={{ pointerEvents: "none" }} />
				</If>
			</View>
		</>
	);
}

type WideLinesProperties = {
	label: string;

	/** How wide the lines are when a character is that wide, in points. */
	width: (character: number) => number;

	children: JSX.Element;
};

/**
 * Lines at their full width, which scroll sideways. A `DiffView` scrolls them too, but tells nobody how far they go, and
 * only the pointer moves them there. The numbers of the lines go out of sight with this.
 */
function WideLines(properties: WideLinesProperties) {
	const character = signal<number | undefined>(undefined);
	const classes = () => stepDetailsClasses();

	return (
		<>
			<View accessibilityElementsHidden class={classes().measure()}>
				<Text
					class={classes().measured()}
					style={{ fontSize: FONT_SIZE }}
					onLayout={({ bounds }) => character.set(bounds.size.width / MEASURED.length)}
				>
					{MEASURED}
				</Text>
			</View>
			<If when={character()}>
				{(measured) => (
					<ScrollRegion horizontal label={properties.label}>
						<View style={{ width: properties.width(measured()) }}>{properties.children}</View>
					</ScrollRegion>
				)}
			</If>
		</>
	);
}
