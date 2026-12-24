import type { ComposerChoices } from "../../../sessions/choices";
import type { SessionRequests } from "../../../sessions/requests";
import type { ReadingPlace, Session } from "../../../sessions/session";
import type { InputRef, ListRef, MotionSpec, ScrollEvent } from "nsh";

import { createMotion, effect, List, signal, untracked, View, windowSize } from "nsh";

import { NoSession } from "../../atoms/no-session";
import { Message } from "../../molecules/message";
import { bindPageKeys, PAGE } from "../../page-keys";
import { Composer } from "../composer";
import { createComposerArrival } from "../composer/arrival";
import { conversationClasses } from "./classes";
import { createTranscriptRoom } from "./room";

/** How close to the end of the transcript, in points, still counts as its end. */
const END_REACH = 24;

// better-motion: 8 points is its distance for a page that comes in. The composer goes much further, and takes longer.
const ENTRANCE_MILLISECONDS = 250;

/** How the first message comes in, while the composer goes down. */
const ENTRANCE: MotionSpec = {
	keyframes: { opacity: [0, 1], translateY: [8, 0] },
	duration: ENTRANCE_MILLISECONDS,
	easing: "easeOut",
};

type ConversationProperties = {
	session: Session;

	/**
	 * The height of the field of the new session, when that has just become this one. The composer then comes from its
	 * place there, and the message comes in. Any other session shows at once.
	 */
	startedFrom?: number;

	/** Why the messages do not show and none can be sent, in place of the transcript. The person can write all the same. */
	unavailable?: string;

	/** Where the person left the transcript. Without one it opens at its end. */
	place?: ReadingPlace;

	/** The person scrolled to a place, or to the end when there is none. */
	onPlaceChange: (place: ReadingPlace | undefined) => void;

	/** What the person wrote in the composer and did not send. */
	draft: string;
	onDraftChange: (text: string) => void;

	/** The composer takes the focus as the conversation shows. */
	autoFocus?: boolean;

	/** Takes the input of the composer, such as to focus it. */
	inputRef?: (input: InputRef) => void;

	choices: ComposerChoices;

	/** What the agent of the session waits for, when the source of the sessions says it. */
	requests?: SessionRequests;

	onSend: (text: string) => void;

	/** Ends the turn of the session, while one runs. */
	onStop?: () => void;
};

/** The screen of an open session. The layout that shows it draws the title above it and the surface under it. */
export function Conversation(properties: ConversationProperties) {
	let transcript: ListRef | undefined;
	let position: ScrollEvent | undefined;
	let isAtEnd = properties.place === undefined;

	const classes = () => conversationClasses();
	const { place, startedFrom } = properties;
	const entrance = startedFrom === undefined ? undefined : createMotion({ enter: ENTRANCE });
	const arrival = startedFrom === undefined ? undefined : createComposerArrival(startedFrom);

	// The composer floats over the transcript, and its height changes with the draft and with what the agent asks.
	// Until the first layout it is about that of the window, so that a card has its place from the first frame.
	const height = signal(untracked(windowSize).height);
	const room = createTranscriptRoom(height, () => isAtEnd);

	effect(() => {
		if (place) transcript?.scrollToIndex({ index: place.message, viewOffset: -place.offset, animated: false });
	});

	const follow = async (event: ScrollEvent) => {
		position = event;
		isAtEnd = event.contentSize.height - event.size.height - event.offset.y <= END_REACH;

		if (isAtEnd) {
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
		const page = PAGE * (position.size.height - room.height());
		const top = position.offset.y + direction * page;

		transcript?.scrollTo({ y: Math.min(end, Math.max(0, top)), animated: false });
	};

	bindPageKeys(turnPage);

	const send = (text: string) => {
		properties.onSend(text);
		transcript?.scrollToEnd({ animated: false });
	};

	return (
		<View class={classes().base()} onLayout={({ bounds }) => height.set(bounds.size.height)}>
			<View class={classes().reader()} style={{ translate: [0, room.shift] }}>
				<List
					ref={(element) => (transcript = element)}
					each={properties.session.transcript}
					keyExtractor={(message) => message.identifier}
					estimatedItemSize={80}
					initialScrollAtEnd={place === undefined}
					initialScrollIndex={place?.message}
					maintainVisibleContentPosition={{ autoscrollToBottomThreshold: END_REACH }}
					testID="transcript"
					style={entrance?.style}
					class={classes().transcript()}
					contentClass={classes().transcriptContent()}
					onContentSizeChange={({ size }) => room.setContentHeight(size.height)}
					// The room of the composer, so that the last message ends above it.
					footer={() => <View style={{ height: room.height() }} />}
					onScroll={(event) => void follow(event)}
				>
					{(message) => <Message message={message()} agent={properties.session.agent} />}
				</List>
			</View>
			<If when={properties.unavailable}>
				{(reason) => (
					<View class={classes().unavailable()} style={{ bottom: room.height() }}>
						<NoSession text={reason()} />
					</View>
				)}
			</If>
			<View class={classes().ground()} style={{ pointerEvents: "none" }} />
			<View class={classes().fade()} style={{ pointerEvents: "none" }} />
			<View
				class={classes().composer()}
				// It covers the transcript from side to side, and only the composer in it takes presses and scrolls.
				style={{ pointerEvents: "box-none" }}
				onLayout={({ bounds }) => {
					if (room.place(bounds.size.height)) arrival?.place();
				}}
			>
				<Composer
					started
					session={properties.session.identifier}
					arrival={arrival}
					choices={properties.choices}
					requests={properties.requests}
					room={height()}
					onMove={(growth, transition) => void room.move(growth, transition)}
					draft={properties.draft}
					autoFocus={properties.autoFocus}
					inputRef={properties.inputRef}
					sendDisabled={properties.unavailable !== undefined}
					onDraftChange={properties.onDraftChange}
					onSend={send}
					onStop={properties.onStop}
				/>
			</View>
		</View>
	);
}
