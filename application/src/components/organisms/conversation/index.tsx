import type { AgentRefresh, ComposerChoices } from "../../../sessions/choices";
import type { OpenHostSession } from "../../../sessions/host-open-session";
import type { ComposerImages } from "../../../sessions/images";
import type { SessionQueue } from "../../../sessions/queue";
import type { SessionRequests } from "../../../sessions/requests";
import type { Session } from "../../../sessions/session";
import type { ReadImage, ShownImage } from "../../../sessions/shown-images";
import type { Reading, StepForm, TranscriptRow } from "../../../sessions/transcript";
import type { ComposerComments } from "../../molecules/draft-comments";
import type { PluginOffProperties } from "../../molecules/plugin-off";
import type { ComposerFiles } from "../composer/completion";
import type { Accessor, InputRef, ListRef, MotionSpec, ScrollEvent, ViewRef } from "nsh";

import { IconButton } from "@jade/components/icon-button";
import { arrowDownIcon, triangleAlertIcon } from "@jade/icons";
import {
	batch,
	cleanup,
	computed,
	createMotion,
	effect,
	inputModality,
	List,
	platform,
	reduceMotion,
	safeAreaInsets,
	signal,
	untracked,
	View,
	windowSize,
} from "nsh";
import { t } from "nsh/i18n";

import { explainReason } from "../../../sessions/failures";
import { showMessageImage } from "../../../sessions/shown-images";
import { choose, createTranscriptReader, isOpened, openRun, rowOf } from "../../../sessions/transcript";
import { AboveKeyboard } from "../../atoms/above-keyboard";
import { EdgeReach } from "../../atoms/edge-reach";
import { SystemButton } from "../../atoms/system-button";
import { createComposerPlace } from "../../composer-place";
import { EmptyPage } from "../../molecules/empty-state";
import { ImageDropArea } from "../../molecules/image-drop-area";
import { Message } from "../../molecules/message";
import { MessageComments } from "../../molecules/message-comments";
import { MessageImages } from "../../molecules/message-images";
import { ReportLine } from "../../molecules/report-line";
import { RestLine } from "../../molecules/rest-line";
import { SessionMessage } from "../../molecules/session-message";
import { StepRun } from "../../molecules/step-run";
import { TurnStatus } from "../../molecules/turn-status";
import { KEYBOARD_MOVE } from "../../motion";
import { bindPageKeys, PAGE } from "../../page-keys";
import { OPENING_SECONDS } from "../../reveal";
import { createSoftEdges, HAS_SOFT_EDGES } from "../../soft-edges";
import { Composer } from "../composer";
import { createComposerArrival } from "../composer/arrival";
import { createArrivals } from "./arrivals";
import { conversationClasses } from "./classes";
import { createTranscriptRoom } from "./room";

/** How close to the end of the transcript, in points, still counts as its end. */
const END_REACH = 24;

/** How long after its motion the last height of something that opens can still come, in milliseconds. */
const FRAME_MILLISECONDS = 50;

/** The space between a line that the keyboard reaches and the composer, in points. */
const LINE_SPACE = 8;

// better-motion: 8 points is its distance for a page that comes in. The composer goes much further, and takes longer.
const ENTRANCE_MILLISECONDS = 250;

/** How the first message comes in, while the composer goes down. */
const ENTRANCE: MotionSpec = {
	keyframes: { opacity: [0, 1], translateY: [8, 0] },
	duration: ENTRANCE_MILLISECONDS,
	easing: "easeOut",
};

/** The space at both sides of a conversation on a phone, in points. */
const PHONE_SIDE = 16;

type ConversationProperties = {
	session: Session;

	/** What the session holds, as far as its host has brought it. */
	opened: OpenHostSession;

	/**
	 * The new session, when that has just become this one. The composer then comes from its place there, and the message
	 * comes in. Any other session shows at once.
	 */
	startedFrom?: string;

	/** Where the person left the transcript, and what they opened in it. It takes what they do from here on. */
	reading: Reading;

	/** What the person wrote in the composer and did not send. */
	draft: string;
	onDraftChange: (text: string) => void;

	/** The composer takes the focus as the conversation shows. */
	autoFocus?: boolean;

	/** Takes the input of the composer, such as to focus it. */
	inputRef?: (input: InputRef) => void;

	choices: ComposerChoices;

	/** The images that wait for the next message. */
	images: ComposerImages;

	/** The comments on lines of a change that wait for it. */
	comments: ComposerComments;

	/** The files that it names, and the search for others. */
	files: ComposerFiles;

	/** Gets an image of a message, when it comes in sight. */
	readImage: ReadImage;

	/** The person opened one of some images large. */
	onOpenImages: (images: readonly ShownImage[], index: number) => void;

	/** The person copies or saves the image of a file. */
	onCopyImage: (file: string) => void;
	onSaveImage: (file: string, name: string) => void;

	/** What the agent of the session waits for. */
	requests: SessionRequests;

	/** What waits for the turn of the session to end. */
	queue: SessionQueue;

	/** What did not happen last with the queue, in words. */
	queueProblem?: string;
	onCloseQueueProblem: () => void;

	/** Has the host look for its agents again, after a failure. */
	refreshAgents: AgentRefresh;

	/** The last message is on its way to the host, and no other one can go. */
	isSending: boolean;

	/** The host takes no message now. The person goes on writing. */
	sendDisabled: boolean;

	/** The plugin of the session is off. The person can read it, and write once it is on again. */
	pluginOff?: PluginOffProperties;

	onSend: (text: string) => void;

	/** Ends the turn of the session, while one runs. */
	onStop?: () => void;

	/** How many sessions under it did not end, at any level, and how many of them can be stopped. */
	liveUnder: number;
	stoppableUnder: number;

	/** Ends their turns, and that of the session when one runs. */
	onStopAll: () => void;
};

/** How far over the composer a transcript that goes on behind it fades out: as far as the button to its end, in points. */
const EDGE_REACH = 44;

/** The screen of an open session. The layout that shows it draws the title above it and the surface under it. */
export function Conversation(properties: ConversationProperties) {
	let input: InputRef | undefined;
	let transcript: ListRef | undefined;
	let position: ScrollEvent | undefined;
	let contentHeight = 0;

	const classes = () => conversationClasses({ isPhone: !platform.desktop });
	const insets = safeAreaInsets();
	const { reading, startedFrom } = properties;

	const edges = createSoftEdges();

	/**
	 * The space around the transcript of a phone. NSH 0.11.0 leaves the sides of the device out of the classes of a
	 * list, and takes either all of them or this.
	 */
	const phoneSpace = () => {
		if (platform.desktop) return undefined;

		const { top, right, left } = insets();

		return {
			gap: 24,
			// The room of the header is a part of the content. NSH 0.11.0 counts an inset twice for one that just fits.
			paddingTop: top + PHONE_SIDE,
			paddingRight: right + PHONE_SIDE,
			paddingLeft: left + PHONE_SIDE,
		};
	};

	/** The room of the header, which the transcript of a phone passes under. */
	const headerRoom = () => (platform.desktop ? undefined : { top: insets().top });

	const { under, spare, covered } = createComposerPlace();

	const isAtEnd = signal(reading.place === undefined);

	// What the person opened stays under the pointer, so the list does not follow its end until they are there again.
	const holdsPlace = signal(false);

	/** Runs while a run opens or closes. Its first points still end in sight, which is no way back to the end. */
	let opening: ReturnType<typeof setTimeout> | undefined;
	cleanup(() => clearTimeout(opening));

	const entrance = startedFrom === undefined ? undefined : createMotion({ enter: ENTRANCE });
	const arrival = startedFrom === undefined ? undefined : createComposerArrival();

	const read = createTranscriptReader();
	const rows = computed(() => read(properties.opened.transcript));

	// A value of its own, because every row reads it, and a piece of an answer changes only the last one.
	const lastRow = computed(() => rows().length - 1);

	/** The transcript shows once the host has brought it, and stays while the host is away. */
	const isThere = computed(() => properties.opened.turn !== undefined);
	const isRunning = computed(() => properties.opened.turn?.state === "running");
	const waitsForPerson = computed(() => properties.opened.turn?.state === "waitingForAnswer");

	// The composer floats over the transcript, and its height changes with the draft and with what the agent asks.
	// Until the first layout it is about that of the window, so that a card has its place from the first frame.
	const height = signal(untracked(windowSize).height);
	const room = createTranscriptRoom(height, () => untracked(isAtEnd));

	/** The composer of a phone changes its form, and its next height comes with that motion. */
	let changesForm = false;

	const placeComposer = (points: number) => {
		// The end of the transcript goes with the composer, as that does with the keyboard.
		if (changesForm && !reduceMotion()) transcript?.animateLayout(KEYBOARD_MOVE);

		changesForm = false;

		if (room.place(points)) arrival?.place();
	};

	/** Brings the person back to where they left the transcript, once that is there. */
	const returnToPlace = (list: ListRef) => {
		transcript = list;
		edges.keep(list);

		const { place } = reading;

		if (place)
			queueMicrotask(() =>
				list.scrollToIndex({ index: rowOf(untracked(rows), place), viewOffset: -place.offset, animated: false }),
			);
	};

	/**
	 * How far the transcript goes past its lower edge, in points. It is as high as the conversation. The last scroll can be
	 * from before the window changed, and one that fits never scrolled.
	 */
	const measureRest = () => contentHeight - untracked(height) - (position?.offset.y ?? 0);

	/** Finds whether the end of the transcript is in sight. */
	const findEnd = () => {
		batch(() => {
			isAtEnd.set(measureRest() <= END_REACH);

			if (isAtEnd() && opening === undefined) holdsPlace.set(false);
		});
	};

	const follow = async (event: ScrollEvent) => {
		position = event;
		contentHeight = event.contentSize.height;
		findEnd();

		if (isAtEnd()) {
			reading.place = undefined;

			return;
		}

		const top = await transcript?.measureScrollPosition();

		// The transcript may have moved on while it was measured.
		const row = top && position === event ? rows().at(top.index) : undefined;

		if (top && row) reading.place = { row: row.key, entry: row.entry, offset: top.offset };
	};

	const turnPage = (direction: 1 | -1) => {
		const top = position?.offset.y ?? 0;
		const page = PAGE * (height() - room.height());
		const end = Math.max(0, top + measureRest());

		transcript?.scrollTo({ y: Math.min(end, Math.max(0, top + direction * page)), animated: false });
	};

	bindPageKeys(turnPage);

	const showEnd = () => transcript?.scrollToEnd({ animated: false });

	/** The person was at the end as they opened an image, which took the keyboard away under its page. */
	let returnsToEnd = false;

	const openImages = (images: readonly ShownImage[], index: number) => {
		returnsToEnd = covered() > 0 && isAtEnd();
		properties.onOpenImages(images, index);
	};

	// The end goes with the keyboard while the conversation is in front, and loses it under another page.
	effect(() => {
		if (covered() > 0 || !returnsToEnd) return;

		returnsToEnd = false;

		const settled = setTimeout(showEnd, 1000 * OPENING_SECONDS);
		cleanup(() => clearTimeout(settled));
	});

	const goToEnd = () => {
		showEnd();

		// The button goes with the press, and the caret would be nowhere. On a phone it would bring the keyboard.
		if (platform.desktop) input?.focus();
	};

	const send = (text: string) => {
		// A message that waits does not come into the transcript yet, and the person can be reading further up.
		const joinsQueue = properties.onStop !== undefined;

		properties.onSend(text);

		if (!joinsQueue) showEnd();
	};

	/** Brings a line that the keyboard reached out from behind the composer, which floats over it. */
	const keepClear = async (line: ViewRef) => {
		if (inputModality() !== "keyboard") return;

		const [measured, view] = await Promise.all([line.measure(), transcript?.measure()]);

		if (!measured || !view) return;

		const bottom = measured.pagePosition.y + measured.bounds.size.height;
		const hidden = bottom + LINE_SPACE - (view.pagePosition.y + view.bounds.size.height - room.height());

		if (hidden > 0) transcript?.scrollTo({ y: (position?.offset.y ?? 0) + hidden, animated: false });
	};

	const chooseForm = (key: string, form: StepForm | undefined) => {
		batch(() => {
			if (form !== undefined) holdsPlace.set(true);

			choose(reading, key, form);
		});
	};

	const openSteps = (run: string, first: string | undefined) => {
		clearTimeout(opening);

		opening = setTimeout(
			() => {
				opening = undefined;
				findEnd();
			},
			1000 * OPENING_SECONDS + FRAME_MILLISECONDS,
		);

		batch(() => {
			holdsPlace.set(true);
			openRun(reading, run, first);
		});
	};

	const arrivals = createArrivals(() => properties.queue.prompts);

	const drawRow = (row: Accessor<TranscriptRow>, index: Accessor<number>) => {
		const arrival = arrivals.enter(untracked(row).key);

		return (
			<>
				<If when={messageOf(row())}>
					{(message) => (
						<Message
							images={
								<If when={message().images.length > 0}>
									<MessageImages
										images={message().images.map(showMessageImage)}
										isOfPerson={message().isOfPerson}
										read={properties.readImage}
										isAway={() => properties.sendDisabled}
										onOpen={(index) => openImages(message().images.map(showMessageImage), index)}
										onCopy={properties.onCopyImage}
										onSave={properties.onSaveImage}
										onReach={(image) => void keepClear(image)}
									/>
								</If>
							}
							text={message().text}
							mentions={message().mentions}
							comments={
								<If when={message().comments.length > 0}>
									<MessageComments comments={message().comments} />
								</If>
							}
							isOfPerson={message().isOfPerson}
							agent={properties.session.agent}
							isGrowing={isRunning() && index() === lastRow()}
							style={arrival?.style}
							onReach={(block) => void keepClear(block)}
						/>
					)}
				</If>
				<If when={fromSessionOf(row())}>
					{(written) => (
						<If
							when={written().sender.purpose === "report"}
							else={<SessionMessage {...written()} style={arrival?.style} onReach={(view) => void keepClear(view)} />}
						>
							<ReportLine
								{...written()}
								isOpen={isOpened(reading.chosen(), written().key)}
								onOpenChange={(isOpen) => chooseForm(written().key, isOpen ? "whole" : undefined)}
								style={arrival?.style}
								onReach={(view) => void keepClear(view)}
							/>
						</If>
					)}
				</If>
				<If when={stepsOf(row())}>
					{(run) => (
						<StepRun
							steps={run().steps}
							folder={properties.session.folder}
							isGrowing={isRunning() && index() === lastRow()}
							waitsForPerson={waitsForPerson() && index() === lastRow()}
							chosen={reading.chosen()}
							onChoose={chooseForm}
							first={reading.openRuns().get(run().key)}
							onOpen={(first) => openSteps(untracked(run).key, first)}
							onReach={(line) => void keepClear(line)}
						/>
					)}
				</If>
			</>
		);
	};

	/** Whether the queue is paused with nothing in it, so that its card is not there to go on with it. */
	const isPausedAlone = () => {
		const { paused, prompts, reports } = properties.queue;

		return paused !== undefined && prompts.length + reports.length === 0;
	};

	/** Why the host stopped following the session, in the place of a transcript that it never brought. */
	const failureText = () => {
		const { status, failure } = properties.opened;

		return status === "failed" && failure && !isThere() ? explainReason(failure) : undefined;
	};

	return (
		<ImageDropArea images={properties.queue.edit?.images ?? properties.images} onDrop={() => input?.focus()}>
			<View class={classes().base()} onLayout={({ bounds }) => height.set(bounds.size.height)}>
				<View class={classes().reader()} style={{ translate: [0, room.shift] }}>
					<If when={isThere()}>
						<List
							ref={returnToPlace}
							each={rows()}
							keyExtractor={(row) => row.key}
							estimatedItemSize={56}
							initialScrollAtEnd={reading.place === undefined}
							initialScrollIndex={reading.place && rowOf(rows(), reading.place)}
							maintainVisibleContentPosition={holdsPlace() ? undefined : { autoscrollToBottomThreshold: END_REACH }}
							testID="transcript"
							style={entrance?.style}
							class={classes().transcript()}
							contentClass={classes().transcriptContent()}
							contentStyle={phoneSpace()}
							scrollbarInset={headerRoom()}
							keyboardDismissMode={platform.desktop ? "none" : "interactive"}
							onContentSizeChange={({ size }) => {
								const hasShrunk = size.height < contentHeight;

								room.setContentHeight(size.height);
								contentHeight = size.height;

								// The room of the keyboard goes after the transcript went to its new end.
								if (holdsPlace() || hasShrunk) findEnd();
							}}
							footer={() => (
								<View>
									<If when={properties.opened.turn}>
										{(turn) => (
											<TurnStatus
												turn={turn()}
												agent={properties.session.agent}
												settlesAfterTurn={properties.session.settlesAfterTurn === true}
												asks={properties.requests.pending.length > 0}
												isTold={rows().at(-1)?.kind === "steps"}
												refresh={properties.refreshAgents}
											/>
										)}
									</If>
									<If
										when={properties.liveUnder > 0 && properties.opened.turn?.state === "idle" && !properties.pluginOff}
									>
										<RestLine
											agent={properties.session.agent}
											count={properties.liveUnder}
											stoppable={properties.stoppableUnder}
											isPaused={properties.queue.paused !== undefined}
											onContinue={isPausedAlone() ? () => void properties.queue.goOn() : undefined}
											disabled={properties.sendDisabled}
											onStopAll={properties.onStopAll}
										/>
									</If>
									{/* The room of the composer and of the keyboard under it, so that the last message ends above both. */}
									<View class={classes().keyboardRoom()} style={{ marginBottom: covered() > 0 ? -spare() : 0 }} />
									<View style={{ height: room.height() }} />
								</View>
							)}
							onScroll={(event) => void follow(event)}
						>
							{drawRow}
						</List>
					</If>
				</View>
				<If when={failureText()}>
					{(reason) => (
						<View class={classes().unavailable()} style={{ bottom: room.height() }}>
							<EmptyPage
								tone="fault"
								glyph={triangleAlertIcon}
								title={t("emptyState.conversation.title")}
								text={reason()}
							/>
						</View>
					)}
				</If>
				<If
					when={HAS_SOFT_EDGES}
					else={
						<>
							<View class={classes().ground()} style={{ pointerEvents: "none" }} />
							<View class={classes().fade()} style={{ pointerEvents: "none" }} />
						</>
					}
				>
					<View
						ios={edges.over("top")}
						class={classes().header()}
						style={{ height: insets().top, pointerEvents: "none" }}
					/>
				</If>
				<AboveKeyboard reach={room.height()} spare={spare()}>
					<If when={isThere() && !isAtEnd()}>
						<View class={classes().toEnd()} style={{ bottom: room.height(), pointerEvents: "box-none" }}>
							<View class={classes().toEndColumn()} style={{ pointerEvents: "box-none" }}>
								<If
									when={platform.desktop}
									else={
										<SystemButton
											testID="toEnd"
											tone="glass"
											label={t("conversation.toEnd")}
											symbol="arrow.down"
											glyph={arrowDownIcon}
											onPress={goToEnd}
										/>
									}
								>
									<View class={classes().toEndSurface()}>
										<IconButton
											icon={arrowDownIcon}
											label={t("conversation.toEnd")}
											tooltipPlacement="top"
											onPress={goToEnd}
										/>
									</View>
								</If>
							</View>
						</View>
					</If>
					<View
						class={classes().composer()}
						ios={edges.over("bottom")}
						// It covers the transcript from side to side, and only the composer in it takes presses and scrolls.
						style={{ pointerEvents: "box-none", paddingBottom: under() }}
						onLayout={({ bounds }) => placeComposer(bounds.size.height)}
					>
						{/* At its end nothing of the transcript passes behind the glass, and its last line has to stay as it is. */}
						<If when={!isAtEnd()}>
							<EdgeReach height={EDGE_REACH} />
						</If>
						<Composer
							started
							// Under the name of the composer that it comes from, NSH moves it from there.
							session={startedFrom ?? properties.session.identifier}
							arrival={arrival}
							choices={properties.choices}
							images={properties.images}
							comments={properties.comments}
							files={properties.files}
							commands={properties.opened.commands}
							onOpenImages={openImages}
							requests={properties.requests}
							queue={properties.queue}
							isLoaded={isThere()}
							queueProblem={properties.queueProblem}
							onCloseQueueProblem={properties.onCloseQueueProblem}
							readImage={properties.readImage}
							room={height() - covered() - (headerRoom()?.top ?? 0)}
							onMove={(growth, transition) => void room.move(growth, transition)}
							onFormChange={() => (changesForm = true)}
							draft={properties.draft}
							autoFocus={properties.autoFocus}
							inputRef={(element) => {
								input = element;
								properties.inputRef?.(element);
							}}
							isSending={properties.isSending}
							sendDisabled={properties.sendDisabled}
							closed={properties.pluginOff}
							onDraftChange={properties.onDraftChange}
							onSend={send}
							onStop={properties.onStop}
							stoppableUnder={properties.stoppableUnder}
							onStopAll={properties.onStopAll}
						/>
					</View>
				</AboveKeyboard>
			</View>
		</ImageDropArea>
	);
}

function messageOf(row: TranscriptRow) {
	return row.kind === "message" ? row : undefined;
}

function fromSessionOf(row: TranscriptRow) {
	return row.kind === "fromSession" ? row : undefined;
}

function stepsOf(row: TranscriptRow) {
	return row.kind === "steps" ? row : undefined;
}
