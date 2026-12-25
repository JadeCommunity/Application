import type { SessionQueue, WaitingPrompt } from "../../../sessions/queue";
import type { ReadImage } from "../../../sessions/shown-images";
import type { Accessor, LayoutAnimationAnimation, ViewRef } from "nsh";

import { Button } from "@jade/components/button";
import { IconButton } from "@jade/components/icon-button";
import { chevronDownIcon, chevronUpIcon, clockIcon, pauseIcon, triangleAlertIcon, xIcon } from "@jade/icons";
import { announce, computed, effect, inputModality, reduceMotion, Scroll, signal, untracked, View } from "nsh";
import { t } from "nsh/i18n";

import { isOneOf } from "../../../host/known";
import { formatCount } from "../../../sessions/format";
import { DOUBLE_PRESS_MILLISECONDS } from "../../double-press";
import { spring } from "../../motion";
import { createPressHold } from "../../press-hold";
import { createStops } from "../../stops";
import { announceQueue } from "./announcements";
import { GAP, promptQueueClasses } from "./classes";
import { areSame, createQueueHeight } from "./height";
import { QueueLine } from "./line";
import { createRemovedPrompts } from "./removed";
import { createReorder, SWAP } from "./reorder";
import { QueuedPrompt, ROW_BUTTONS } from "./row";

/** The pauses with a text of their own. A newer host can have others. */
const TOLD_PAUSES = ["turnNotFinished", "hostStopped", "imagesNotTaken", "notReadable"] as const;

/** The lines over the rows. */
const PROBLEM = "queueProblem";
const HEAD = "queueHead";

// better-motion: 0.3 s is its spring for a small swap, and a row is as high as two lines of a text. The card of a request
// comes in 0.4 s and goes in 0.3 s, and no gap opens between the two.
const ROW_MOVE = spring(0.3);
const CARD_MOVE = spring(0.4);

/** Over how many points the rows fade out where more of them are. */
const FADE = 16;

type PromptQueueProperties = {
	queue: SessionQueue;

	/** Whether the host has brought the session. */
	isLoaded: boolean;

	/** What did not happen last with the queue, in words. */
	problem?: string;
	onCloseProblem: () => void;

	/** Whether a turn runs, which ends when a prompt goes now. */
	isRunning: boolean;

	/** The card of a request is over it, which is more urgent, so one line stands for the rows until the person opens it. */
	isBehind: boolean;

	/** Another card that stays is over it, so it has no corners of its own. */
	isUnder?: boolean;

	/** The most that the rows take of the screen, in points. */
	maxHeight: number;

	/** The host takes nothing now. */
	disabled: boolean;

	read: ReadImage;
	isAway: Accessor<boolean>;

	/** The card gets higher by `growth` points, or lower, with that motion or at once. */
	onMove: (growth: number, transition?: LayoutAnimationAnimation) => void;

	/** The caret is for the composer again. */
	onLeave: () => void;

	/** Takes what moves the keyboard to the last row. */
	focusRef?: (focus: () => void) => void;
};

/**
 * What waits for the turn to end, on the top edge of the composer. The first one is at the top, from where it goes into the
 * transcript. A new one comes out from behind the field.
 */
export function PromptQueue(properties: PromptQueueProperties) {
	let card: ViewRef | undefined;
	let list: ViewRef | undefined;

	const prompts = computed(() => properties.queue.prompts);
	const paused = computed(() => properties.queue.paused);

	const waiting = computed(() => prompts().map(({ identifier }) => identifier), { equals: areSame });

	const isSent = (prompt: string) => properties.queue.isSent(prompt);
	const removed = createRemovedPrompts({ waiting, isSent });
	const keys = removed.rows;

	/** Moves a prompt before another row. One that was removed is no place for the host, so the next one that waits is. */
	const moveBefore = (key: string, before: string | undefined) => {
		const place = before === undefined ? -1 : keys().indexOf(before);
		const next =
			place === -1
				? undefined
				: keys()
						.slice(place)
						.find((other) => waiting().includes(other));

		return properties.queue.move(key, next);
	};

	const reorder = createReorder({
		keys,
		gap: GAP,
		onTake: () => press.release(),
		onMove: moveBefore,
		onRelease: () => properties.onLeave(),
	});

	const currentRows = computed(() =>
		reorder.order().flatMap((key) => prompts().find(({ identifier }) => identifier === key) ?? removed.find(key) ?? []),
	);

	// As the first prompt goes, the rows of a queue that scrolls all go up.
	const press = createPressHold(currentRows);

	/** The rows as they show, which the pointer may be moving. */
	const rows = computed(press.shown);
	const shownKeys = computed(() => rows().map(({ identifier }) => identifier), { equals: areSame });

	/** The person opened the rows under the card of a request. */
	const isOpened = signal(false);
	const isFolded = computed(() => properties.isBehind && !isOpened());
	const showsRows = computed(() => shownKeys().length > 0 && !isFolded());
	const hasHead = computed(() => prompts().length > 0 && (paused() !== undefined || properties.isBehind));
	const lines = computed(() => [...(properties.problem === undefined ? [] : [PROBLEM]), ...(hasHead() ? [HEAD] : [])]);

	const height = createQueueHeight({
		lines,
		rows: () => (showsRows() ? shownKeys() : []),
		isLoaded: () => properties.isLoaded,
		maximum: () => properties.maxHeight,
		hasStarted: isSent,
		card: () => card,
		transition: () => (properties.isBehind ? CARD_MOVE : ROW_MOVE),
		onMove: (growth, transition) => properties.onMove(growth, transition),
	});

	// Rows that trade places without the pointer go there with a motion.
	let order: readonly string[] = [];
	let wasHeld = false;

	effect(() => {
		const [now, held] = [shownKeys(), reorder.held()];
		const isMoved = now.length === order.length && now.some((key, at) => key !== order[at]);

		if (isMoved && held === undefined && !wasHeld && !reduceMotion()) list?.animateLayout(SWAP);

		order = now;
		wasHeld = held !== undefined;
	});

	const pauseText = () => {
		const reason = paused();

		return reason && t(`queue.paused.${isOneOf(TOLD_PAUSES, reason) ? reason : "other"}`);
	};

	const countText = () =>
		prompts().length === 1 ? t("queue.one") : t("queue.count", { count: formatCount(prompts().length) });

	announceQueue(() => (properties.isLoaded ? { prompts: waiting(), paused: pauseText() } : undefined));

	const stops = createStops({
		order: () => [...keys()],
		buttons: ROW_BUTTONS,
		// The last one is next to the field, and mostly the one that the person has in mind.
		start: () => keys().at(-1),
		follow: () => undefined,
		onReach: (stop) => stops.element(stop)?.reveal({ vertical: "nearest", animated: false }),
		onPastEnd: () => properties.onLeave(),
	});

	properties.focusRef?.(() => {
		if (isFolded()) isOpened.set(true);

		stops.focus(keys().at(-1));
	});

	let hasPointer = false;
	let actedAt = 0;

	/** The person took the keyboard out of the list since it came in last, so nothing brings it back there. */
	let hasLeft = false;

	/** A removed prompt goes back to the field, which can ask the person first. */
	let isRestoring = false;

	// The rows come under the pointer that answered a request.
	let wasBehind = untracked(() => properties.isBehind);

	effect(() => {
		if (wasBehind && !properties.isBehind) actedAt = Date.now();

		wasBehind = properties.isBehind;
	});

	/**
	 * Whether a press is the second one of a double one that sent or removed a prompt, or that answered a request. It does
	 * nothing more, because the row of another prompt can be under the pointer by then, or the button that takes the first one
	 * back.
	 */
	const isSecondPress = () => inputModality() === "pointer" && Date.now() - actedAt < DOUBLE_PRESS_MILLISECONDS;

	const act = (run: () => void) => {
		if (isSecondPress()) return;

		actedAt = Date.now();
		run();
	};

	const forgetRemoved = () => {
		if (!hasPointer && !stops.hasKeyboard() && !isRestoring) removed.forget();
	};

	const remove = async (prompt: WaitingPrompt) => {
		// The keyboard stays on the row, which takes the prompt back, and the pointer leaves the caret to the composer.
		if (inputModality() !== "keyboard") properties.onLeave();

		if (hasPointer || stops.hasKeyboard()) removed.keep(prompt);

		// Without an answer it can be gone all the same, and then its row has the only copy of it.
		if (await properties.queue.remove(prompt.identifier)) announce(t("queue.removed"));
	};

	const restore = async (prompt: WaitingPrompt) => {
		isRestoring = true;

		const isBack = await properties.queue.restore(prompt);

		isRestoring = false;

		// The person kept the change that the field has, so the row still has the only copy of the prompt.
		if (!isBack) return;

		removed.forget(prompt.identifier);
		properties.onLeave();
		forgetRemoved();
	};

	/** Sends a prompt now. The keyboard goes on with the next one, which is no reason to leave the list. */
	const sendNow = async (key: string) => {
		const isKeyboard = inputModality() === "keyboard";
		const index = waiting().indexOf(key);

		if (!isKeyboard) properties.onLeave();

		await properties.queue.sendNow(key);

		// The host can take long, and the person writes somewhere else by then.
		if (!isKeyboard || hasLeft) return;

		const others = waiting().filter((other) => other !== key);

		if (others.length === 0) return properties.onLeave();

		stops.focus(others[Math.min(index, others.length - 1)]);
	};

	/** Moves a prompt by one place, and says where it is then. */
	const step = async (key: string, by: 1 | -1) => {
		const index = keys().indexOf(key) + by;

		if (index < 0 || index >= keys().length) return;

		if (!(await moveBefore(key, keys().at(by === 1 ? index + 1 : index))) || !keys().includes(key)) return;

		announce(t("queue.moved", { position: formatCount(keys().indexOf(key) + 1), count: formatCount(keys().length) }));
	};

	/** Whether nothing is over that part, which has the corners of the card then. */
	const isFirst = (part: string) =>
		!properties.isBehind && properties.isUnder !== true && (lines().at(0) ?? rows().at(0)?.identifier) === part;

	const classes = () =>
		promptQueueClasses({
			isBehind: properties.isBehind || properties.isUnder === true,
			isPushed: height.isPushed(),
		});

	return (
		<View
			ref={(element) => (card = element)}
			testID="queue"
			class={classes().base()}
			style={{ height: height.card() }}
			// The rows fold under a request, also during a press.
			onTouchStart={press.hold}
			onTouchEnd={press.end}
			onTouchCancel={press.release}
			accessibilityElementsHidden={lines().length === 0 && keys().length === 0}
		>
			<View class={classes().surface()} />
			<View class={classes().content()}>
				<View class={classes().parts()}>
					<If when={properties.problem}>
						{(problem) => (
							<QueueLine
								name={PROBLEM}
								icon={triangleAlertIcon}
								text={problem()}
								attention
								isFirst={isFirst(PROBLEM)}
								height={height}
							>
								<IconButton
									icon={xIcon}
									label={t("failures.close")}
									onPress={() => {
										properties.onCloseProblem();
										properties.onLeave();
									}}
								/>
							</QueueLine>
						)}
					</If>
					<If when={hasHead()}>
						<QueueLine
							name={HEAD}
							icon={paused() === undefined ? clockIcon : pauseIcon}
							text={(isFolded() ? undefined : pauseText()) ?? countText()}
							attention={paused() !== undefined}
							isFirst={isFirst(HEAD)}
							height={height}
						>
							<If when={paused() !== undefined && !isFolded()}>
								<Button
									label={t("queue.continue")}
									disabled={properties.disabled}
									onPress={() => {
										properties.onLeave();
										void properties.queue.goOn();
									}}
								/>
							</If>
							<If when={properties.isBehind}>
								<IconButton
									icon={isFolded() ? chevronUpIcon : chevronDownIcon}
									label={t(isFolded() ? "queue.open" : "queue.fold")}
									tooltipPlacement="top"
									onPress={() => isOpened.set(isFolded())}
								/>
							</If>
						</QueueLine>
					</If>
					<If when={showsRows()}>
						<Scroll
							ref={reorder.setScroll}
							role="group"
							accessibilityLabel={t("queue.label")}
							fadingEdgeLength={FADE}
							class={classes().rows()}
							style={{ height: height.rows(), maxHeight: properties.maxHeight }}
							onScroll={({ offset }) => reorder.scrolled(offset.y)}
							onFocusIn={() => {
								hasLeft = false;
								stops.enter();
							}}
							onFocusOut={() => {
								hasLeft = stops.leave();
								forgetRemoved();
							}}
							onMouseEnter={() => (hasPointer = true)}
							onMouseLeave={() => {
								hasPointer = false;
								forgetRemoved();
							}}
						>
							<View ref={(element) => (list = element)} class={classes().rowsContent()}>
								<Each of={rows()} key={(prompt) => prompt.identifier}>
									{(prompt, index) => {
										const { identifier } = prompt();
										const isGone = () => !keys().includes(identifier);

										return (
											<QueuedPrompt
												prompt={prompt()}
												index={index()}
												count={rows().length}
												isFirst={isFirst(identifier)}
												isEdited={properties.queue.edit?.identifier === identifier}
												isSending={properties.queue.sending === identifier}
												isRemoved={removed.find(identifier) !== undefined}
												isGone={isGone()}
												stopsTurn={properties.isRunning}
												disabled={properties.disabled}
												stops={stops}
												reorder={reorder}
												read={properties.read}
												isAway={properties.isAway}
												onPlace={(bounds) => {
													reorder.place(identifier, bounds);
													height.measure(identifier, bounds.size.height);
												}}
												onChange={() => {
													if (!isSecondPress() && !isGone())
														void properties.queue.change(identifier).then(properties.onLeave);
												}}
												onRemove={() => act(() => void remove(prompt()))}
												onRestore={() => act(() => void restore(prompt()))}
												onSendNow={() => act(() => void sendNow(identifier))}
												onStep={(by) => void step(identifier, by)}
											/>
										);
									}}
								</Each>
							</View>
						</Scroll>
					</If>
				</View>
			</View>
		</View>
	);
}
