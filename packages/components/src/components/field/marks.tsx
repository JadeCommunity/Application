import type { Bounds } from "nsh";

import { computed, signal, Text, View } from "nsh";

import { fieldClasses } from "./classes";

/** A part of a text that stands out, in the units of a string. */
export type FieldMark = { start: number; end: number };

type FieldMarksProperties = {
	value: string;
	marks: readonly FieldMark[];

	/** Where the input is in the field. */
	place: Bounds;

	/** Where the caret is in the text, and in the input. It has no height while it is out of sight. */
	caret: { index: number; bounds?: Bounds };

	/** Whether the input tells where its caret goes. */
	focused: boolean;

	/** The classes of the input, whose lines are then those of this text. */
	inputClass?: string;
};

type Line = { start: number; top: number; height: number };

/**
 * Draws the marks of a field under its text. An input of the system has one look for all of its text, so this is the same
 * text once more behind it, of which only the marks show.
 */
export function FieldMarks(properties: FieldMarksProperties) {
	const classes = () => fieldClasses();
	const lines = signal<readonly Line[]>([]);
	const height = signal(0);

	const textHeight = () => {
		const last = lines().at(-1);

		return last ? last.top + last.height : 0;
	};

	/**
	 * How far the input scrolled its text, in points. NSH does not tell it, but where the caret is in the input and in the
	 * text does. Without a caret in sight nobody knows, and a mark at the wrong place is worse than none.
	 */
	const offset = computed(() => {
		const { place, caret, focused } = properties;

		if (height() <= place.size.height + 1) return 0;

		const { index, bounds } = caret;
		const line = lines().findLast(({ start }) => start <= index);

		if (!focused || !line || !bounds || bounds.size.height === 0) return undefined;

		const padding = (height() - textHeight()) / 2;
		const inLine = Math.floor(padding + (line.height - bounds.size.height) / 2);

		return Math.max(0, line.top + inLine - bounds.origin.y);
	});

	const parts = computed(() => {
		const { value, marks } = properties;
		const edges = [0, ...marks.flatMap(({ start, end }) => [start, end]), value.length];

		return edges.slice(1).map((end, index) => ({ text: value.slice(edges[index], end), isMark: index % 2 === 1 }));
	});

	return (
		<View
			class={classes().marks()}
			style={{
				left: properties.place.origin.x,
				top: properties.place.origin.y,
				width: properties.place.size.width,
				height: properties.place.size.height,
				pointerEvents: "none",
				opacity: offset() === undefined ? 0 : 1,
			}}
			accessibilityElementsHidden
		>
			<Text
				class={classes().markedText({ class: properties.inputClass })}
				style={{
					width: properties.place.size.width,
					// All of the text, also where the input scrolls it or shares its room with buttons.
					maxHeight: 1_000_000,
					flexGrow: 0,
					flexShrink: 0,
					flexBasis: "auto",
					transform: [{ translateY: -(offset() ?? 0) }],
				}}
				onLayout={({ bounds }) => height.set(bounds.size.height)}
				onTextLayout={({ lines: laidOut }) => {
					let start = 0;

					lines.set(
						laidOut.map(({ text, bounds }) => {
							const line = { start, top: bounds.origin.y, height: bounds.size.height };

							start += text.length;

							return line;
						}),
					);
				}}
			>
				<Each of={parts()}>{(part) => <Text class={part().isMark ? classes().mark() : ""}>{part().text}</Text>}</Each>
			</Text>
		</View>
	);
}
