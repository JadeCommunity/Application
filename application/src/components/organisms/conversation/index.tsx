import type { ReadingPlace, Session } from "../../../sessions/session";
import type { ListRef, ScrollEvent } from "nsh";

import { effect, keymap, List, signal, View } from "nsh";

import { Composer } from "../../molecules/composer";
import { Message } from "../../molecules/message";
import { conversationClasses } from "./classes";

/** How close to the end of the transcript, in points, still counts as its end. */
const END_REACH = 24;

/** How far below the composer's upper edge the transcript is gone, so that what is large still shows behind the edge. */
const FADE_DEPTH = 16;

/** How much of the transcript a page key moves over. The rest stays in sight, so that the person finds the line again. */
const PAGE = 0.9;

type ConversationProperties = {
	session: Session;

	/** Where the person left the transcript. Without one it opens at its end. */
	place?: ReadingPlace;

	/** The person scrolled to a place, or to the end when there is none. */
	onPlaceChange: (place: ReadingPlace | undefined) => void;

	/** Whether a dialog is over the window, which then takes the keys. */
	covered?: boolean;

	/** What the person wrote in the composer and did not send. */
	draft: string;
	onDraftChange: (text: string) => void;

	/** The composer takes the focus as the conversation shows. */
	autoFocus?: boolean;

	onSend: (text: string) => void;
};

/** The screen of an open session. The layout that shows it draws the title above it and the surface under it. */
export function Conversation(properties: ConversationProperties) {
	let transcript: ListRef | undefined;
	let position: ScrollEvent | undefined;

	const classes = () => conversationClasses();
	const { place } = properties;

	// The composer floats over the transcript, and its height changes with the draft.
	const composerHeight = signal(0);
	const fadedHeight = () => Math.max(0, composerHeight() - FADE_DEPTH);

	effect(() => {
		if (place) transcript?.scrollToIndex({ index: place.message, viewOffset: -place.offset, animated: false });
	});

	const follow = async (event: ScrollEvent) => {
		position = event;

		if (event.contentSize.height - event.size.height - event.offset.y <= END_REACH) {
			properties.onPlaceChange(undefined);

			return;
		}

		const top = await transcript?.measureScrollPosition();

		// The transcript may have moved on while it was measured.
		if (top && position === event) properties.onPlaceChange({ message: top.index, offset: top.offset });
	};

	const turnPage = (direction: 1 | -1) => {
		if (!position) return;

		const end = Math.max(0, position.contentSize.height - position.size.height);
		const page = PAGE * (position.size.height - composerHeight());
		const top = position.offset.y + direction * page;

		transcript?.scrollTo({ y: Math.min(end, Math.max(0, top)), animated: false });
	};

	// Tab does not stop at the transcript, so its keys work from wherever the focus is, the composer included.
	effect(() => {
		if (!properties.covered)
			keymap.bind({ pagedown: () => turnPage(1), pageup: () => turnPage(-1) }, { when: "always", repeat: true });
	});

	const send = (text: string) => {
		properties.onSend(text);
		transcript?.scrollToEnd({ animated: false });
	};

	return (
		<View class={classes().base()}>
			<List
				ref={(element) => (transcript = element)}
				each={properties.session.transcript}
				keyExtractor={(message) => message.identifier}
				estimatedItemSize={80}
				initialScrollAtEnd={place === undefined}
				initialScrollIndex={place?.message}
				maintainVisibleContentPosition={{ autoscrollToBottomThreshold: END_REACH }}
				testID="transcript"
				class={classes().transcript()}
				contentClass={classes().transcriptContent()}
				// The room of the composer and of the fade over it, so that the last message ends clear of both.
				footer={() => <View style={{ height: composerHeight() + FADE_DEPTH }} />}
				onScroll={(event) => void follow(event)}
			>
				{(message) => <Message message={message()} agent={properties.session.agent} />}
			</List>
			<View class={classes().fade()} style={{ bottom: fadedHeight(), pointerEvents: "none" }} />
			<View class={classes().faded()} style={{ height: fadedHeight(), pointerEvents: "none" }} />
			<View
				class={classes().composer()}
				// It covers the transcript from side to side, and only the composer in it takes presses and scrolls.
				style={{ pointerEvents: "box-none" }}
				onLayout={({ bounds }) => composerHeight.set(bounds.size.height)}
			>
				<Composer
					floating
					model={properties.session.model}
					effort={properties.session.effort}
					draft={properties.draft}
					autoFocus={properties.autoFocus}
					onDraftChange={properties.onDraftChange}
					onSend={send}
				/>
			</View>
		</View>
	);
}
