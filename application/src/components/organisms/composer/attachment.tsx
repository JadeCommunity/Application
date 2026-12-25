import type { SessionRequests } from "../../../sessions/requests";
import type { AttachedCard } from "../../molecules/request-card/card";
import type { Accessor, JSX, LayoutAnimationAnimation, ViewRef } from "nsh";

import { announce, batch, cleanup, createMotion, effect, reduceMotion, signal, untracked, View } from "nsh";
import { t } from "nsh/i18n";

import { DOUBLE_PRESS_MILLISECONDS } from "../../double-press";
import { describeRequest } from "../../molecules/request-card/content";
import { fadeWithLessMotion, spring } from "../../motion";
import { attachmentClasses } from "./classes";

// better-motion: 0.4 s is between its springs for a tab and for a drawer, and an exit runs shorter than its enter.
const ARRIVING_SECONDS = 0.4;
const LEAVING_SECONDS = 0.3;

// better-motion: a small swap fades in 150 ms.
const SWAP_MILLISECONDS = 150;

/** The card on the top edge of a composer. It stays a moment after its answer, to go with a motion. */
export type Attachment = {
	/** What shows, also while it goes. */
	card: Accessor<AttachedCard | undefined>;

	/** Whether the card has its room, or gets it now. */
	isOpen: Accessor<boolean>;

	/** The height of the card, in points. There is none in the first frame of one that did not arrive just now. */
	height: Accessor<number | undefined>;

	/** Whether the card took the place of another one. */
	isNext: Accessor<boolean>;

	/** The card before it, which stays under it until the room has the height of the new one. */
	outgoing: Accessor<AttachedCard | undefined>;

	/**
	 * Whether a card is in its place for so long that a press on it is meant for it. The one before a card had its answers in
	 * the same place, and a card can come under a pointer that presses something else (T-0191).
	 */
	takesAnswers: (card: AttachedCard) => boolean;

	/** A press came before that, so it belongs to those before the card. The time begins again, as others can follow it. */
	waitAgain: () => void;

	/** The person answered what shows, so the caret is for the composer once that goes. */
	expectAnswer: (expected: boolean) => void;

	/** Takes away what says that another client answered. */
	close: () => void;

	/** The keyboard came into the card, or left it. */
	setKeyboard: (hasKeyboard: boolean) => void;

	/** Takes the view whose frame follows the card. */
	setRegion: (region: ViewRef) => void;

	/** The layout gave the card a height. One that arrives gets its room then, so that it comes out as it is. */
	measure: (points: number) => void;
};

type AttachmentOptions = {
	requests: Accessor<SessionRequests | undefined>;

	/** The composer gets higher by `growth` points with that motion, or lower, so the transcript goes with it. */
	onMove: (growth: number, transition: LayoutAnimationAnimation) => void;

	/** The card goes with what had the keyboard or a press, and the caret would be nowhere. */
	onLeave: () => void;
};

/** What tells a card from the one before it. */
function keyOf(card: AttachedCard | undefined): string | undefined {
	return card && (card.request?.identifier ?? `answered/${card.answeredElsewhere?.identifier}`);
}

/** What the person answers with a press on the card. */
function contentOf(card: AttachedCard | undefined): string | undefined {
	return card && JSON.stringify([keyOf(card), card.request]);
}

/** Brings each request of a session out from behind the top edge of its composer, and takes it back. */
export function createAttachment({ requests, onMove, onLeave }: AttachmentOptions): Attachment {
	/** The card after `shown`, which keeps what another client did in sight until the person had a chance to read it. */
	const nextAfter = (shown: AttachedCard | undefined): AttachedCard | undefined => {
		const { pending = [], answeredElsewhere } = requests() ?? {};
		const [request] = pending;

		if (request && request.identifier === shown?.request?.identifier) return { ...shown, request };

		const isElsewhere = answeredElsewhere !== undefined && answeredElsewhere.identifier === shown?.request?.identifier;

		if (request) return { request, answeredElsewhere: isElsewhere ? answeredElsewhere : undefined };

		if (isElsewhere) return { answeredElsewhere };

		return shown?.request ? undefined : shown;
	};

	// One that waits already when the composer shows is there from the first frame.
	const card = signal(untracked(() => nextAfter(undefined)));
	const isOpen = signal(card() !== undefined);
	const height = signal<number>();
	const isNext = signal(false);
	const outgoing = signal<AttachedCard>();

	/** The last card that was in its place for long enough, with what it asked. */
	const ready = signal<string>();
	let isArriving = false;
	let arrivesUntil = 0;
	let isAnswered = false;
	let hasKeyboard = false;
	let region: ViewRef | undefined;
	let leaving: ReturnType<typeof setTimeout> | undefined;
	let covering: ReturnType<typeof setTimeout> | undefined;

	/** The card that the layout gave a place, when it takes answers, and what waits for that. */
	let placed: string | undefined;
	let readyAt = 0;
	let waiting: ReturnType<typeof setTimeout> | undefined;

	/** Lets the card take answers a while after it is in its place, which it is in that many seconds. */
	const waitForPlace = (seconds: number) => {
		// Another card can come before the time of this one is over.
		const waits = contentOf(card());

		readyAt = Math.max(readyAt, Date.now() + seconds * 1000 + DOUBLE_PRESS_MILLISECONDS);
		clearTimeout(waiting);
		waiting = setTimeout(() => ready.set(waits), readyAt - Date.now());
	};

	const forgetOutgoing = () => {
		clearTimeout(covering);
		outgoing.set(undefined);
	};

	const forget = () => {
		batch(() => {
			card.set(undefined);
			height.set(undefined);
			isNext.set(false);
			forgetOutgoing();
			ready.set(undefined);
		});

		placed = undefined;
		clearTimeout(waiting);
	};

	cleanup(() => {
		clearTimeout(leaving);
		clearTimeout(covering);
		clearTimeout(waiting);
	});

	/** Moves the edge of the card and the end of the transcript together. */
	const move = (next: number | undefined, seconds: number) => {
		const from = isOpen() ? (height() ?? 0) : 0;
		const transition = spring(seconds);

		region?.animateLayout(transition);
		onMove((next ?? 0) - from, transition);

		batch(() => {
			if (next !== undefined) height.set(next);

			isOpen.set(next !== undefined);
		});
	};

	const tell = ({ request, answeredElsewhere }: AttachedCard) => {
		if (answeredElsewhere) announce(t("request.answeredElsewhere"));

		if (request?.kind === "permission") announce(describeRequest(request));

		if (request?.kind === "question") announce(t("request.questionArrived", { title: request.title }));
	};

	const arrive = (next: AttachedCard) => {
		clearTimeout(leaving);
		tell(next);

		batch(() => {
			forgetOutgoing();
			isNext.set(isOpen());

			if (isOpen() && !reduceMotion()) {
				outgoing.set(card());
				covering = setTimeout(forgetOutgoing, ARRIVING_SECONDS * 1000);
			}

			card.set(next);
			isArriving = !reduceMotion();

			// With less motion the card fades in and out at its place.
			if (reduceMotion()) {
				fadeWithLessMotion();
				isOpen.set(true);
			}
		});
	};

	const leave = () => {
		isArriving = false;

		if (reduceMotion()) {
			fadeWithLessMotion();
			isOpen.set(false);
			forget();

			return;
		}

		move(undefined, LEAVING_SECONDS);
		leaving = setTimeout(forget, LEAVING_SECONDS * 1000);
	};

	const show = (next: AttachedCard | undefined) => {
		const shown = isOpen() ? card() : undefined;

		if (keyOf(next) === keyOf(shown)) {
			if (!next) return;

			const isChanged = contentOf(next) !== contentOf(shown);

			card.set(next);

			// The request itself can change, such as when its agent adds to it. Whoever read the one before has not read this
			// one, so a press that was meant for that answers nothing.
			if (isChanged) waitForPlace(0);

			return;
		}

		if (shown && (isAnswered || hasKeyboard)) onLeave();

		isAnswered = false;
		hasKeyboard = false;

		if (next) return arrive(next);

		leave();
	};

	effect(() => {
		const next = nextAfter(untracked(() => (isOpen() ? card() : undefined)));

		untracked(() => show(next));
	});

	return {
		card,
		isOpen,
		height,
		isNext,
		outgoing,
		takesAnswers: (asked) => contentOf(asked) === ready() && keyOf(asked) === keyOf(card()),
		waitAgain: () => waitForPlace(0),
		expectAnswer: (expected) => {
			isAnswered = expected;
		},
		close: () => {
			isAnswered = true;
			show(undefined);
		},
		setKeyboard: (next) => {
			hasKeyboard = next;
		},
		setRegion: (element) => (region = element),
		measure: (points) => {
			const isNew = placed !== keyOf(card());

			placed = keyOf(card());

			if (isArriving) {
				isArriving = false;
				arrivesUntil = Date.now() + ARRIVING_SECONDS * 1000;
				waitForPlace(ARRIVING_SECONDS);
				move(points, ARRIVING_SECONDS);

				return;
			}

			// A card finds its height in more than one layout, and a height that is set at once would end its motion.
			if (isOpen() && points !== height() && Date.now() < arrivesUntil) {
				waitForPlace(ARRIVING_SECONDS);

				return move(points, ARRIVING_SECONDS);
			}

			if (isNew) waitForPlace(0);

			if (isOpen()) height.set(points);
		},
	};
}

type AttachmentRegionProperties = {
	attachment: Attachment;
	children: (card: Accessor<AttachedCard>) => JSX.Element;
};

/** The room of a card behind the top edge of the field. The card keeps to its top, so it comes out from behind that. */
export function AttachmentRegion(properties: AttachmentRegionProperties) {
	const { attachment } = properties;
	const classes = () => attachmentClasses();

	const shown = () => [attachment.outgoing(), attachment.card()].filter((card) => card !== undefined);

	return (
		<View
			ref={attachment.setRegion}
			testID="attachment"
			class={classes().base()}
			style={{ height: attachment.isOpen() ? attachment.height() : 0 }}
			accessibilityElementsHidden={!attachment.isOpen()}
			onFocusIn={() => attachment.setKeyboard(true)}
			onFocusOut={() => attachment.setKeyboard(false)}
		>
			{/* It fills the room also while the card has another height, and its border adds nothing to that. */}
			<If when={attachment.card()}>
				<View class={classes().surface()} />
			</If>
			<Each of={shown()} key={keyOf}>
				{(card) => {
					const entrance = untracked(attachment.isNext)
						? createMotion({ enter: "fadeIn", duration: SWAP_MILLISECONDS })
						: undefined;

					const isOutgoing = () => keyOf(card()) === keyOf(attachment.outgoing());

					return (
						<View
							class={attachmentClasses({ isOutgoing: isOutgoing() }).card()}
							style={{ ...entrance?.style, pointerEvents: isOutgoing() ? "none" : "auto" }}
							accessibilityElementsHidden={isOutgoing()}
							onLayout={({ bounds }) => {
								if (!isOutgoing()) attachment.measure(bounds.size.height);
							}}
						>
							{/* What goes away stays in sight around the new card, and not through it. */}
							<View class={classes().cover()} />
							{properties.children(card)}
						</View>
					);
				}}
			</Each>
		</View>
	);
}
