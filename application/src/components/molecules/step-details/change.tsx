import type { FileChange } from "../../../sessions/transcript";
import type { ViewRef } from "nsh";

import { computed, inputModality, signal, Text, View } from "nsh";
import { DiffView } from "nsh/base";

import { stepDetailsClasses } from "./classes";

/**
 * The most lines, before and after, of a change that is as high as its lines. NSH draws every one of them then, which takes
 * 0.2 s for this many and 10 s for 1500, and a request carries many more (T-0186).
 */
const WHOLE_LINES = 400;

type ChangeProperties = {
	/** The change, with the path of its file, which also names the language of its text. */
	change: Pick<FileChange, "path" | "oldText" | "newText">;

	/** The path to show over it. */
	path?: string;

	/** Shows the change so that somebody can read all of it, in a view that scrolls. */
	reading?: Reading;
};

type Reading = {
	/** What the change is, for screen readers. */
	label: string;

	/** The height of the view around it, in points. A change that is too long to be drawn whole scrolls in as much. */
	room: number;
};

/** A change of a file, line by line. Without `reading`, it scrolls by itself in a low box, down and sideways. */
export function Change(properties: ChangeProperties) {
	let box: ViewRef | undefined;

	/** The keyboard came to the lines, whose keys scroll them, or the view around them when they fit. */
	const isReached = signal(false);

	const isLong = computed(() => {
		const { oldText, newText } = properties.change;

		return countLineFeeds(oldText ?? "") + countLineFeeds(newText) > WHOLE_LINES;
	});

	const classes = () => stepDetailsClasses({ isRead: properties.reading !== undefined });

	return (
		<>
			<If when={properties.path}>{(path) => <Text class={classes().path()}>{path()}</Text>}</If>
			<View
				ref={(element) => (box = element)}
				role={properties.reading && "group"}
				accessibilityLabel={properties.reading?.label}
				class={classes().box()}
				onFocusIn={() => {
					if (!properties.reading || inputModality() !== "keyboard") return;

					isReached.set(true);

					// The last lines of one that scrolls would stay under the edge of the view around it.
					if (isLong()) box?.reveal({ vertical: "nearest", animated: false });
				}}
				onFocusOut={() => isReached.set(false)}
			>
				<DiffView
					testID="change"
					oldValue={properties.change.oldText ?? ""}
					newValue={properties.change.newText}
					language={properties.change.path}
					layout="unified"
					// A sign before each changed line, because its color alone does not say what it is to everyone.
					indicators="classic"
					// What goes on past the edge could be missed.
					softWrap={properties.reading !== undefined}
					fontSize={12}
					class={classes().changes()}
					style={{ maxHeight: isLong() ? properties.reading?.room : undefined }}
				/>
				{/* The lines would cover the ring of their own view. */}
				<If when={isReached()}>
					<View class={classes().ring()} style={{ pointerEvents: "none" }} />
				</If>
			</View>
		</>
	);
}

function countLineFeeds(text: string): number {
	return text.split("\n").length - 1;
}
