import type { SessionQueue, WaitingPrompt } from "../../../sessions/queue";
import type { ReadImage } from "../../../sessions/shown-images";
import type { LayoutAnimationAnimation, Signal, ViewRef } from "nsh";

import { Button } from "@jade/components/button";
import { createEdgeFade } from "@jade/components/edge-fade";
import { IconButton } from "@jade/components/icon-button";
import {
	chevronDownIcon,
	chevronUpIcon,
	clockIcon,
	messageSquareReplyIcon,
	pauseIcon,
	triangleAlertIcon,
	xIcon,
} from "@jade/icons";
import {
	announce,
	cleanup,
	computed,
	effect,
	inputModality,
	linkedSignal,
	platform,
	reduceMotion,
	screenReaderEnabled,
	Scroll,
	signal,
	untracked,
	View,
} from "nsh";
import { t } from "nsh/i18n";

import { isOneOf } from "../../../host/known";
import { formatCount } from "../../../sessions/format";
import { DOUBLE_PRESS_MILLISECONDS } from "../../double-press";
import { spring } from "../../motion";
import { OtherSessionsContext } from "../../other-sessions";
import { createPressHold } from "../../press-hold";
import { createStops } from "../../stops";
import { isTextLarge } from "../../text-size";
import { announceQueue } from "./announcements";
import { QueueToggle } from "./button";
import { EDGES, OVERLAP, promptQueueClasses } from "./classes";
import { areSame, createQueueHeight } from "./height";
import { QueueLine } from "./line";
import { createRemovedPrompts } from "./removed";
import { createReorder, SWAP } from "./reorder";
import { QueuedPrompt, ROW_BUTTONS } from "./row";

/** The pauses with a text of their own. A newer host can have others. */
const TOLD_PAUSES = ["turnNotFinished", "hostStopped", "imagesNotTaken", "notReadable", "wokenTooOften"] as const;

/** The lines over the rows. */
const PROBLEM = "queueProblem";
const HEAD = "queueHead";

/** The line under them, for the reports, which the agent gets after the prompts. */
const REPORTS = "queueReports";

// better-motion: 0.3 s is its spring for a small swap, and a row is as high as two lines of a text. The card of a request
// comes in 0.4 s and goes in 0.3 s, and no gap opens between the two.
const ROW_MOVE = spring(0.3);
const CARD_MOVE = spring(0.4);

/** How long the row of a prompt stays on a phone after the person removed it, which no pointer leaves there. */
const REMOVED_MILLISECONDS = 8000;

/** Over how many points the rows fade out where more of them are. */
const FADE = 16;

/** Under this width the buttons of the next prompt would leave a few words of it, so they come with the pointer, in points. */
const LEAST_WIDTH = 520;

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

	/** The most that the rows take of the screen, in points. With 0, the card over them needs all of it. */
	maxHeight: number;

	/** The host is away, so it takes nothing and gives no image. */
	disabled: boolean;

	/** The plugin of the session is off, so nothing goes on until it is on again. */
	isPluginOff: boolean;

	read?: ReadImage;

	/** The card gets higher by `growth` points, or lower, with that motion or at once. */
	onMove: (growth: number, transition?: LayoutAnimationAnimation) => void;

	/** The caret is for the composer again. */
	onLeave: () => void;

	/** Takes what moves the keyboard to the last row. */
	focusRef?: (focus: () => void) => void;
};

/**
 * What waits for the turn to end, as one card that comes out from behind the composer. The prompt that goes next stands for the
 * queue, with the number of the others, and a press shows all of them. From its place it goes into the transcript.
 */
export function PromptQueue(properties: PromptQueueProperties) {
	let card: ViewRef | undefined;
	let list: ViewRef | undefined;

	const fade = createEdgeFade("vertical", FADE);
	const prompts = computed(() => properties.queue.prompts);
	const reports = computed(() => properties.queue.reports, { equals: areSame });
	const paused = computed(() => properties.queue.paused);
	const others = OtherSessionsContext();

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
		onTake: () => press.release(),
		onMove: moveBefore,
		onRelease: () => properties.onLeave(),
	});

	const currentRows = computed(() =>
		reorder.order().flatMap((key) => prompts().find(({ identifier }) => identifier === key) ?? removed.find(key) ?? []),
	);

	// As the first prompt goes, the rows of a queue that scrolls all go up.
	const press = createPressHold(currentRows);

	/** Whether prompts stand behind the next one. While the host is away and brings the session again, that stays as it was. */
	const hasOthers = computed<boolean>((previous = false) => (properties.isLoaded ? keys().length > 1 : previous));

	/** The person opened the queue. It closes with the last prompt behind the next one, and as another session opens. */
	const isUnfolded = linkedSignal(() => {
		hasOthers();

		return false;
	});

	// Under a request, a line stands for all of them, and opens all of them.
	const showsNextAlone = computed(() => !isUnfolded() && !properties.isBehind);

	/** The rows as they show, which the pointer may be moving. */
	const rows = computed(() => (showsNextAlone() ? press.shown().slice(0, 1) : press.shown()));
	const shownKeys = computed(() => rows().map(({ identifier }) => identifier), { equals: areSame });

	/** The person opened the rows under the card of a request. */
	const isOpened = signal(false);
	const hasRoom = () => properties.maxHeight > 0;
	const isFolded = computed(() => properties.isBehind && !(isOpened() && hasRoom()));
	const showsRows = computed(() => shownKeys().length > 0 && !isFolded());
	const showsReports = computed(() => reports().length > 0 && !isFolded());
	const isEmpty = computed(() => prompts().length === 0 && reports().length === 0);
	const hasHead = computed(() => !isEmpty() && (paused() !== undefined || properties.isBehind));
	const lines = computed(() => [...(properties.problem === undefined ? [] : [PROBLEM]), ...(hasHead() ? [HEAD] : [])]);

	const height = createQueueHeight({
		lines,
		rows: () => (showsRows() ? shownKeys() : []),
		foot: () => (showsReports() ? [REPORTS] : []),
		isLoaded: () => properties.isLoaded,
		maximum: () => properties.maxHeight,
		// Nothing takes a report away but the agent that gets it.
		hasStarted: (part) => (part === REPORTS ? !isFolded() : isSent(part)),
		card: () => card,
		edges: EDGES,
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
		if (properties.isPluginOff && paused() !== undefined) return t("pluginSwitch.queue");

		const reason = paused();
		const { wakes } = properties.queue;

		if (reason === "wokenTooOften" && wakes !== undefined)
			return wakes === 1 ? t("queue.wokenOnce") : t("queue.wokenTimes", { count: formatCount(wakes) });

		return reason && t(`queue.paused.${isOneOf(TOLD_PAUSES, reason) ? reason : "other"}`);
	};

	const reportsText = () => {
		const [first] = reports();

		if (reports().length > 1) return t("queue.reports", { count: formatCount(reports().length) });

		return t("started.report", { title: others.find(first)?.title ?? t("started.gone") });
	};

	const promptsText = () =>
		prompts().length === 1 ? t("queue.one") : t("queue.count", { count: formatCount(prompts().length) });

	const countText = () => {
		if (reports().length === 0) return promptsText();

		return prompts().length === 0 ? reportsText() : t("queue.both", { prompts: promptsText(), reports: reportsText() });
	};

	announceQueue(() => (properties.isLoaded ? { prompts: waiting(), paused: pauseText() } : undefined));

	const stops = createStops({
		order: () => (showsNextAlone() ? keys().slice(0, 1) : [...keys()]),
		buttons: ROW_BUTTONS,
		// The last one is next to the field, and mostly the one that the person has in mind.
		start: () => keys().at(-1),
		follow: () => undefined,
		onReach: (stop) => stops.element(stop)?.reveal({ vertical: "nearest", animated: false }),
		onPastEnd: () => properties.onLeave(),
	});

	properties.focusRef?.(() => {
		if (isFolded()) isOpened.set(true);

		isUnfolded.set(true);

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

	// The next prompt takes the place of the one that a turn that ended took, with its buttons under the pointer.
	let next = untracked(() => keys().at(0));

	effect(() => {
		const first = keys().at(0);

		if (first !== next && showsNextAlone()) actedAt = Date.now();

		next = first;
	});

	/**
	 * Whether a press is the second one of a double one that sent or removed a prompt, or that answered a request, or comes
	 * right after another prompt took the place of the one that it was for. It does nothing more, because the row of another
	 * prompt can be under the pointer by then, or the button that takes the first one back.
	 */
	const isSecondPress = () => inputModality() === "pointer" && Date.now() - actedAt < DOUBLE_PRESS_MILLISECONDS;

	const removeOnce = (prompt: WaitingPrompt) => {
		if (isSecondPress()) return Promise.resolve(false);

		actedAt = Date.now();

		return remove(prompt);
	};

	const act = (run: () => void) => {
		if (isSecondPress()) return;

		actedAt = Date.now();
		run();
	};

	const forgetRemoved = () => {
		if (!hasPointer && !stops.hasKeyboard() && !isRestoring) removed.forget();
	};

	/** The row that a finger moved away from its red button. */
	const openRow = signal<string>();

	let forgetting: ReturnType<typeof setTimeout> | undefined;

	cleanup(() => clearTimeout(forgetting));

	/** Keeps the row of a removed prompt on a phone. A screen reader can take long to come to it, so there it stays. */
	const keepForFinger = (prompt: WaitingPrompt) => {
		removed.forget();
		removed.keep(prompt);
		clearTimeout(forgetting);

		if (screenReaderEnabled()) return;

		forgetting = setTimeout(forgetRemoved, REMOVED_MILLISECONDS);
	};

	const remove = async (prompt: WaitingPrompt) => {
		// The keyboard stays on the row, which takes the prompt back, and the pointer leaves the caret to the composer.
		if (inputModality() !== "keyboard") properties.onLeave();

		if (!platform.desktop) keepForFinger(prompt);

		if (hasPointer || stops.hasKeyboard()) removed.keep(prompt);

		// Without an answer it can be gone all the same, and then its row has the only copy of it.
		const isGone = await properties.queue.remove(prompt.identifier);

		if (isGone) announce(t("queue.removed"));

		return isGone;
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

	/** Moves a prompt by one place, among the others that show then, and says where it is. */
	const step = async (key: string, by: 1 | -1) => {
		const index = keys().indexOf(key) + by;

		if (index < 0 || index >= keys().length) return;

		isUnfolded.set(true);

		if (!(await moveBefore(key, keys().at(by === 1 ? index + 1 : index))) || !keys().includes(key)) return;

		announce(t("queue.moved", { position: formatCount(keys().indexOf(key) + 1), count: formatCount(keys().length) }));
	};

	const width = signal(0);

	/** The rows that the pointer and the keyboard are on. */
	const pointed = signal<string>();
	const focused = signal<string>();

	const follow = (row: Signal<string | undefined>, key: string, isThere: boolean) => {
		if (isThere) return row.set(key);

		if (untracked(row) === key) row.set(undefined);
	};

	/** While no other row has the buttons, the next prompt does, because the person mostly has that one in mind. */
	const hasNextButtons = computed(
		() => width() >= LEAST_WIDTH && !properties.isBehind && pointed() === undefined && focused() === undefined,
	);

	const hasToggle = computed(() => hasOthers() && !properties.isBehind);

	const togglePlace = (index: number) => {
		if (!hasToggle()) return "none";

		if (index === 0) return "beside";

		// A phone has no buttons in line to keep, and no room to give away.
		return platform.desktop ? "above" : "none";
	};

	const toggle = () => (
		<QueueToggle
			icon={isUnfolded() ? chevronDownIcon : chevronUpIcon}
			isOpen={isUnfolded()}
			count={isUnfolded() ? undefined : `+${formatCount(keys().length - 1)}`}
			label={isUnfolded() ? t("queue.nextAlone") : t("queue.others", { count: formatCount(keys().length - 1) })}
			isHidden={reorder.held() !== undefined}
			onPress={() => {
				// The keyboard stays on the button. The pointer gives the caret to the composer, and a row that had the keyboard
				// can go meanwhile, so the list forgets it.
				if (inputModality() !== "keyboard") {
					stops.reset();
					properties.onLeave();
				}

				isUnfolded.set(!isUnfolded());
			}}
		/>
	);

	const classes = () => promptQueueClasses({ isPushed: height.isPushed(), isPhone: !platform.desktop });

	const hasParts = () => lines().length > 0 || keys().length > 0 || reports().length > 0;

	/**
	 * The card with the part of it that the field hides. Its height is not known before the layout has measured what it holds,
	 * and a session that did not load holds nothing, whose edges alone would be a line over the field.
	 */
	const wholeHeight = () => {
		const points = hasParts() ? height.card() : 0;

		return points === undefined || points === 0 ? points : points + OVERLAP;
	};

	return (
		<View
			ref={(element) => (card = element)}
			testID="queue"
			class={classes().base()}
			style={{ height: wholeHeight(), marginBottom: wholeHeight() === 0 ? 0 : -OVERLAP }}
			onLayout={({ bounds }) => width.set(bounds.size.width)}
			// The rows fold under a request, also during a press.
			onTouchStart={press.hold}
			onTouchEnd={press.end}
			onTouchCancel={press.release}
			accessibilityElementsHidden={!hasParts()}
		>
			<View class={classes().surface()} />
			<View class={classes().content()}>
				<View>
					<If when={properties.problem}>
						{(problem) => (
							<QueueLine name={PROBLEM} icon={triangleAlertIcon} text={problem()} attention height={height}>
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
							isStacked={paused() !== undefined && !properties.isBehind && isTextLarge()}
							height={height}
						>
							{/* No agent takes a message while the plugin is off, and the composer has what turns it on. */}
							<If when={paused() !== undefined && !isFolded() && !properties.isPluginOff}>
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
									disabled={!hasRoom()}
									onPress={() => isOpened.set(isFolded())}
								/>
							</If>
						</QueueLine>
					</If>
					<If when={showsRows()}>
						<Scroll
							ref={reorder.setScroll}
							scrollable={fade.scrollable()}
							role="group"
							accessibilityLabel={t("queue.label")}
							fadingEdgeLength={fade.length}
							class={classes().rows()}
							style={{ height: height.rows(), maxHeight: properties.maxHeight, maskImage: fade.mask() }}
							onLayout={({ bounds }) => fade.setViewport(bounds.size)}
							onScroll={({ offset }) => {
								fade.scrolled(offset);
								reorder.scrolled(offset.y);
								openRow.set(undefined);
							}}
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
							<View ref={(element) => (list = element)} onLayout={({ bounds }) => fade.setContent(bounds.size)}>
								<Each of={rows()} key={(prompt) => prompt.identifier}>
									{(prompt, index) => {
										const { identifier } = prompt();
										const isGone = () => !keys().includes(identifier);

										return (
											<QueuedPrompt
												prompt={prompt()}
												index={index()}
												count={keys().length}
												isAlone={showsNextAlone()}
												toggle={<If when={index() === 0 && hasToggle()}>{toggle()}</If>}
												togglePlace={togglePlace(index())}
												isNext={index() === 0 && hasNextButtons()}
												hasRoom={showsNextAlone() && width() >= LEAST_WIDTH}
												onPointer={(isThere) => follow(pointed, identifier, isThere)}
												onKeyboard={(isThere) => follow(focused, identifier, isThere)}
												onOpenAll={() => isUnfolded.set(true)}
												isEdited={properties.queue.edit?.identifier === identifier}
												isSending={properties.queue.sending === identifier}
												isRemoved={removed.find(identifier) !== undefined}
												isGone={isGone()}
												stopsTurn={properties.isRunning}
												disabled={properties.disabled}
												stops={stops}
												reorder={reorder}
												read={properties.read}
												onPlace={(bounds) => {
													reorder.place(identifier, bounds);
													height.measure(identifier, bounds.size.height);
												}}
												onChange={() => {
													if (!isSecondPress() && !isGone())
														void properties.queue.change(identifier).then(properties.onLeave);
												}}
												onRemove={() => removeOnce(prompt())}
												isOpen={openRow() === identifier}
												isAnyOpen={openRow() !== undefined}
												onOpenChange={(isOpen) => openRow.set(isOpen ? identifier : undefined)}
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
					<If when={showsReports()}>
						<QueueLine
							name={REPORTS}
							icon={messageSquareReplyIcon}
							text={reportsText()}
							attention={false}
							height={height}
						/>
					</If>
				</View>
			</View>
		</View>
	);
}
