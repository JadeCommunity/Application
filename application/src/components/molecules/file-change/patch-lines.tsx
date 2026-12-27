import type { PatchSize } from "../../../changes/patch";

import { computed, inputModality, platform, safeAreaInsets, signal, View } from "nsh";
import { DiffView } from "nsh/base";
import { t } from "nsh/i18n";

import { changeWidth } from "../step-details/change-size";
import { WideLines } from "../step-details/wide-lines";
import { patchLinesClasses } from "./classes";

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

type PatchLinesProperties = {
	/** The path of the file, which also names the language of its text. */
	path: string;
	patch: string;
	size: PatchSize;

	/** As in `FileChange`. */
	room?: number;
	isNarrow: boolean;
};

/** The lines of a patch, with a sign before each changed one, because its color alone does not say what it is to everyone. */
export function PatchLines(properties: PatchLinesProperties) {
	const insets = safeAreaInsets();

	/** The keyboard came to the lines, whose keys scroll them. */
	const isReached = signal(false);

	const fills = () => properties.room === undefined;
	const isLong = () => properties.size.lines > WHOLE.lines || properties.size.characters > WHOLE.characters;
	const isWide = computed(() => properties.size.longest > LONGEST_WRAPPED_LINE);
	const classes = () => patchLinesClasses({ fills: fills() });
	const label = () => t("changes.file.label", { path: properties.path });

	/** How wide the numbers of the lines before are, with the space at their left, in points. */
	const oldNumbers = () => properties.size.numberColumns * NUMBER_WIDTH + NUMBER_SPACE;

	const drawLines = () => (
		<DiffView
			testID="patch"
			patch={properties.patch}
			language={properties.path}
			layout="unified"
			indicators="classic"
			styles={properties.isNarrow ? { side: { marginLeft: -oldNumbers() } } : undefined}
			softWrap={!isWide()}
			fontSize={FONT_SIZE}
			contentInset={fills() ? { bottom: insets().bottom } : undefined}
			class={classes().lines()}
			style={{ maxHeight: isLong() ? properties.room : undefined }}
		/>
	);

	return (
		<View
			role="group"
			accessibilityLabel={label()}
			class={classes().base()}
			onFocusIn={() => isReached.set(inputModality() === "keyboard")}
			onFocusOut={() => isReached.set(false)}
		>
			<If when={isWide()} else={drawLines()}>
				<WideLines label={label()} fontSize={FONT_SIZE} width={(character) => changeWidth(properties.size, character)}>
					{drawLines()}
				</WideLines>
			</If>
			{/* The lines would cover the ring of their own view. */}
			<If when={isReached()}>
				<View class={classes().ring()} style={{ pointerEvents: "none" }} />
			</If>
		</View>
	);
}
