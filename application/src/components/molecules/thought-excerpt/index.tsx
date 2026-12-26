import type { ScrollEvent } from "nsh";

import { createEdgeFade } from "@jade/components/edge-fade";
import { computed, List, untracked, View } from "nsh";
import { TextView } from "nsh/base";

import { createReveal } from "../../reveal";
import { growing, isTextLarge } from "../../text-size";
import { thoughtExcerptClasses } from "./classes";
import { createParagraphReader } from "./paragraphs";

/** How many lines of a thought show while the agent writes it, and the height of one, in points. */
const linesShown = () => (isTextLarge() ? 3 : 5);
const lineHeight = () => growing(20);

/** The space over and under the lines, which is that of their classes. */
const SPACE = 12;

/** How close to its end, in points, still counts as the end. */
const END_REACH = 8;

/** Over how many points the text fades out where there is more of it. */
const FADE = 16;

type ThoughtExcerptProperties = {
	text: string;

	/** Whether it shows. It comes and goes with a motion. */
	open: boolean;

	/** Whether the agent is still writing it. The marks that it has not closed yet then show as if it had. */
	isWritten: boolean;

	/** The person scrolled away from the end to read, or came back to it. */
	onHoldChange: (isHeld: boolean) => void;
};

/**
 * The last lines of a thought, which follow its end while it grows. The person can scroll in it. It draws only the
 * paragraphs in sight, however long the thought is.
 */
export function ThoughtExcerpt(properties: ThoughtExcerptProperties) {
	const classes = () => thoughtExcerptClasses();
	const { height, isThere } = createReveal(() => properties.open, untracked(() => linesShown() * lineHeight()) + SPACE);

	return (
		<If when={isThere()}>
			<View class={classes().base()} style={{ height: height() }}>
				<Lines {...properties} />
			</View>
		</If>
	);
}

function Lines(properties: ThoughtExcerptProperties) {
	const classes = () => thoughtExcerptClasses();
	const read = createParagraphReader();
	const paragraphs = computed(() => read(properties.text));
	const fade = createEdgeFade("vertical", FADE);

	let place = 0;
	let isHeld = false;

	const follow = ({ contentSize, size, offset }: ScrollEvent) => {
		fade.scrolled(offset);

		const isAtEnd = contentSize.height - size.height - offset.y <= END_REACH;

		// The text can grow a moment before the list follows it, so only a way back up is one of the person.
		const next = isAtEnd ? false : isHeld || offset.y < place;
		place = offset.y;

		if (next === isHeld) return;

		isHeld = next;
		properties.onHoldChange(next);
	};

	return (
		<List
			testID="thoughtExcerpt"
			each={paragraphs()}
			keyExtractor={(_, index) => String(index)}
			estimatedItemSize={3 * lineHeight()}
			initialScrollAtEnd
			maintainVisibleContentPosition={{ autoscrollToBottomThreshold: END_REACH }}
			// It would show all the time, because the text moves under it. The fade says that there is more.
			scrollbar={false}
			scrollable={fade.scrollable()}
			fadingEdgeLength={fade.length}
			class={classes().lines()}
			contentClass={classes().content()}
			style={{ height: linesShown() * lineHeight(), maskImage: fade.mask() }}
			onLayout={({ bounds }) => fade.setViewport(bounds.size)}
			onContentSizeChange={({ size }) => fade.setContent(size)}
			onScroll={follow}
		>
			{(paragraph, index) => (
				<TextView
					markdown={paragraph()}
					options={{
						streaming: properties.isWritten && index() === paragraphs().length - 1,
						preserveLineBreaks: true,
					}}
					selectable
					class={classes().text()}
				/>
			)}
		</List>
	);
}
