import type { AnswerDraft } from "../../../sessions/drafts";
import type { SessionRequests } from "../../../sessions/requests";
import type { AttachedCard } from "./card";
import type { PermissionOption, PermissionRequest, Question, QuestionAnswer, RequestFailure } from "jade-client";
import type { Bounds, ScrollRef, Signal } from "nsh";

import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { ScrollRegion } from "@jade/components/scroll-region";
import { checkIcon, chevronDownIcon, triangleAlertIcon, xIcon } from "@jade/icons";
import { announce, computed, effect, signal, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { isBlank, showHidden } from "../../../hidden-characters";
import { explainReason } from "../../../sessions/failures";
import { formatCount } from "../../../sessions/format";
import { besideLine, MOST_SCALE } from "../../text-size";
import { LEAST_ANSWERS, PermissionAnswers, rejects } from "./answers";
import { createItemPlaces } from "./body-height";
import { requestCardClasses } from "./classes";
import { describeQuestionGaps, isKnown } from "./content";
import { Notice } from "./notice";
import { PermissionDetails } from "./permission";
import { hasFoot, hasOnlyAnswers, hasOptions, QuestionFoot, QuestionOptions } from "./question";
import { divideRoom, endOfSeen, SPACE, takeWhole } from "./room";

type RequestCardProperties = {
	card: AttachedCard;
	requests: SessionRequests;

	/** The most that the card can take of the screen, in points. Its parts that can be long scroll. */
	maxHeight: number;

	/**
	 * What is around the card scrolls all of it, so that the card is as high as what it says. `maxHeight` is then what shows
	 * of it at once. Only a change that is too long to be drawn whole and answers without an end still scroll by themselves.
	 */
	isWhole?: boolean;

	/** Tells the least height with which the card shows what it asks for. */
	onNeed: (points: number) => void;

	/** Whether a press on the card is meant for it. Until then it answers nothing. */
	takesAnswers: boolean;

	/** Something was pressed before that. */
	onEarlyPress: () => void;

	/** The person gave an answer, which is on its way. */
	onAnswer: () => void;

	/** The answer did not reach the agent, and the card stays. */
	onFailure: () => void;

	/** The person closes what the card says once there is nothing to answer. */
	onClose: () => void;
};

/** The least of a longer body of a question, in points, which shows its first lines. */
const LEAST_QUESTION = 84;

/** With less than this, in points, a long answer of the person scrolls sooner, so that the question stays in sight. */
const LOW_CARD = 300;

/**
 * What the agent asks, with its answers. The title and the button that sends stay in sight, and what is between them scrolls.
 * It also says when another client gave the last answer.
 *
 * A permission always shows the first lines of what it allows. Without the room for them it takes no answer that allows.
 */
export function RequestCard(properties: RequestCardProperties) {
	const failure = signal<RequestFailure>();
	const heights = { note: signal(0), title: signal(0), body: signal(0), notices: signal(0), foot: signal(0) };

	/** What the agent asks for in the body, which the notices and the whole title of a question stand over. */
	const content = { top: signal(0), height: signal(0) };
	const places = createItemPlaces();
	const seen = { command: signal<Bounds>(), part: signal<Bounds>() };
	const hasMoreBelow = signal(false);
	let isSending = false;
	let body: ScrollRef | undefined;

	const classes = () => requestCardClasses();
	const request = () => properties.card.request;
	const count = () => properties.requests.pending.length;

	const failureText = () => {
		const reason = failure();

		return reason && t("request.failed", { reason: explainReason(reason) });
	};

	const send = async (answer: () => Promise<RequestFailure | undefined>) => {
		// Also a key and a screen reader come here. The button is never off, which a screen reader would say with each card.
		if (!properties.takesAnswers) return properties.onEarlyPress();

		// A second press while the first answer is on its way answers nothing more.
		if (isSending) return;

		isSending = true;
		failure.set(undefined);
		properties.onAnswer();

		const answered = request()?.identifier;
		const reason = await answer();

		isSending = false;

		// The request can be gone all the same, when another client was faster or its turn ended.
		if (!reason || isClosed(reason) || request()?.identifier !== answered) return;

		failure.set(reason);
		body?.scrollTo({ y: 0, animated: false });
		announce(failureText() ?? "");
		properties.onFailure();
	};

	const permission = () => {
		const shown = request();

		return shown?.kind === "permission" ? shown : undefined;
	};

	const question = () => {
		const shown = request();

		return shown?.kind === "question" ? shown : undefined;
	};

	const title = computed(() => {
		const asked = permission();

		return showHidden(question()?.title ?? (isBlank(asked?.detail) ? t("request.permission") : (asked?.detail ?? "")));
	});

	const answerQuestion = (asked: Question, answer: QuestionAnswer) =>
		void send(() => properties.requests.answerQuestion(asked, answer));

	/** What stands over everything in the body. Those of a permission are with its details, which have to show with them. */
	const notices = computed(() => {
		const asked = question();

		return [failureText() ?? [], asked ? describeQuestionGaps(asked) : []].flat();
	});

	/** Whether something is in the body besides the rest of a title that is cut. */
	const hasContent = computed(() => {
		const asked = question();

		if (asked === undefined) return request() !== undefined;

		return Boolean(asked.detail) || hasOptions(asked) || notices().length > 0;
	});

	/**
	 * The pointer does not reach the answers yet, so they show no mark under it. A card with something to pick or to write
	 * takes that at once, and only its answers wait.
	 */
	const isCovered = computed(() => {
		const asked = question();

		return !properties.takesAnswers && (asked === undefined ? permission() !== undefined : hasOnlyAnswers(asked));
	});

	const showsFoot = computed(() => {
		const asked = question();

		return asked === undefined ? permission() !== undefined : hasFoot(asked);
	});

	/** The height of the body without the whole title. */
	const contentHeight = () => content.height() + (notices().length > 0 ? heights.notices() + SPACE : 0);

	const hasParts = () => permission()?.content?.some(isKnown) === true;

	const room = computed(() => {
		const parts = {
			note: properties.card.answeredElsewhere ? heights.note() : 0,
			title: heights.title(),
			body: hasContent() ? contentHeight() : 0,
			seen: permission()
				? content.top() + endOfSeen(seen.command(), hasParts() ? seen.part() : undefined)
				: LEAST_QUESTION,
			foot: showsFoot() ? heights.foot() : 0,
			leastAnswers: LEAST_ANSWERS,
			isPermission: permission() !== undefined,
		};

		return properties.isWhole ? takeWhole(properties.maxHeight, parts) : divideRoom(properties.maxHeight, parts);
	});

	const titleLines = () => (room().titleLines === Infinity ? undefined : room().titleLines);
	const isTitleCut = computed(() => room().isTitleCut);
	const hasBody = computed(() => hasContent() || isTitleCut());

	/** Why the person cannot see what they would allow, so that nothing here allows it. */
	const refusal = computed(() => {
		const asked = permission();

		if (asked === undefined) return undefined;

		if (isBlank(asked.title) && !hasParts()) return t("request.unnamed");

		return heights.body() > 0 && !room().fits ? t("request.outOfSight") : undefined;
	});

	const isOutOfSight = () => refusal() !== undefined;

	const bodyHeight = computed(() => {
		if (heights.body() === 0) return undefined;

		if (isOutOfSight()) return 0;

		if (permission()) return Math.min(heights.body(), room().body);

		return places.fit(heights.body(), room().body, content.top());
	});

	const answerPermission = (asked: PermissionRequest, option: PermissionOption) => {
		if (isOutOfSight() && !rejects(option)) return;

		void send(() => properties.requests.answerPermission(asked, option.identifier));
	};

	/** What is under the lower edge of the body: more of what the person allows, or only the words of the agent about it. */
	const goesOnText = () => {
		const count = (permission()?.content?.length ?? 0) + 1;

		if (isTitleCut() && contentHeight() <= room().body) return t("request.goesOnDetail");

		return count > 1 ? t("request.goesOnParts", { count: formatCount(count) }) : t("request.goesOn");
	};

	/** The layout gave a part of the card its height or its place, from which the card knows what it needs. */
	const place = (write: () => void) => {
		write();
		properties.onNeed(room().need);
	};

	const measure =
		(height: Signal<number>) =>
		({ bounds }: { bounds: Bounds }) =>
			place(() => height.set(bounds.size.height));

	const allowed = computed(() => JSON.stringify(permission()));

	// An agent can change a request that shows, and the start of the other one has to be in sight.
	effect(() => {
		allowed();
		body?.scrollTo({ y: 0, animated: false });
	});

	const drawBody = () => (
		<>
			<If when={notices().length > 0}>
				<View class={classes().bodyContent()} onLayout={measure(heights.notices)}>
					<Each of={notices()}>{(text) => <Notice text={text()} />}</Each>
				</View>
			</If>
			<If when={question() && isTitleCut()}>
				<Text class={classes().wholeTitle()}>{title()}</Text>
			</If>
			<If when={hasContent()}>
				<View
					class={classes().bodyContent()}
					onLayout={({ bounds }) =>
						place(() => {
							content.top.set(bounds.origin.y);
							content.height.set(bounds.size.height);
						})
					}
				>
					<If when={permission()}>
						{(asked) => (
							<PermissionDetails
								request={asked()}
								// A change that scrolls by itself leaves half of the page to the finger that scrolls that.
								room={properties.isWhole ? properties.maxHeight / 2 : room().body}
								onPlace={(what, bounds) => place(() => seen[what].set(bounds))}
							/>
						)}
					</If>
					<If when={question()?.detail}>
						{(detail) => <Text class={classes().detail()}>{showHidden(detail())}</Text>}
					</If>
					<If when={question()}>
						{(asked) => (
							<QuestionOptions
								question={asked()}
								draft={properties.requests.draftOf(asked())}
								places={places}
								onDraftChange={(draft: AnswerDraft) => properties.requests.setDraft(asked(), draft)}
								onAnswer={(answer) => answerQuestion(asked(), answer)}
							/>
						)}
					</If>
				</View>
			</If>
			{/* The words of the agent come last, so that they never push away what it asks for. */}
			<If when={permission() && isTitleCut()}>
				<View class={classes().wholeDetail()}>
					<Text class={classes().noteText()}>{t("request.wholeDetail")}</Text>
					<Text class={classes().wholeDetailText()}>{title()}</Text>
				</View>
			</If>
		</>
	);

	return (
		<View
			testID="request"
			role="group"
			accessibilityLabel={request() ? title() : answeredText(properties.card)}
			class={classes().base()}
			// Without the room for what it says, it goes on behind the header, with its answers in sight.
			style={{ maxHeight: isOutOfSight() || properties.isWhole ? undefined : properties.maxHeight }}
			onTouchStart={() => {
				if (!properties.takesAnswers) properties.onEarlyPress();
			}}
		>
			<If when={properties.card.answeredElsewhere}>
				<View class={classes().note()} onLayout={measure(heights.note)}>
					<Icon glyph={checkIcon} class={classes().noteIcon()} />
					<Text class={classes().noteText()}>{answeredText(properties.card)}</Text>
					<If when={!request()}>
						<IconButton
							icon={xIcon}
							label={t("request.close")}
							class={classes().dismiss()}
							onPress={properties.onClose}
						/>
					</If>
				</View>
			</If>
			<If when={request()}>
				<View class={classes().titleLine()}>
					<View class={classes().dotPlace()} style={besideLine(22)}>
						<View class={classes().dot()} />
					</View>
					<View class={classes().titleColumn()}>
						<Text class={classes().title()} style={{ numberOfLines: titleLines() }}>
							{title()}
						</Text>
						{/* It is not drawn, and tells how high all of the title is at this width. */}
						<View accessibilityElementsHidden class={classes().titleMeasure()}>
							<Text class={classes().title()} onLayout={measure(heights.title)}>
								{title()}
							</Text>
						</View>
					</View>
					<If when={count() > 1 || question() !== undefined}>
						<View class={classes().ends()} style={besideLine(22)}>
							<If when={count() > 1}>
								<Text maxFontSizeMultiplier={MOST_SCALE} class={classes().position()}>
									{t("request.position", { position: 1, count: count() })}
								</Text>
							</If>
							<If when={question()}>
								{(asked) => (
									<IconButton
										icon={xIcon}
										label={t("request.dismiss")}
										class={classes().dismiss()}
										onPress={() => answerQuestion(asked(), { type: "dismissed" })}
									/>
								)}
							</If>
						</View>
					</If>
				</View>
			</If>
			<If when={refusal()}>
				{(reason) => (
					<View testID="requestOutOfSight" class={classes().note()}>
						<Icon glyph={triangleAlertIcon} class={classes().failureIcon()} />
						<Text class={classes().failureText()}>{reason()}</Text>
					</View>
				)}
			</If>
			<If when={hasBody()}>
				<If
					when={properties.isWhole}
					else={
						<ScrollRegion
							ref={(scroll) => (body = scroll)}
							label={title()}
							testID="requestBody"
							// Without a height, it takes no space of its own between the parts either.
							class={classes().body({ class: isOutOfSight() ? "-mt-3" : undefined })}
							contentClass={classes().bodyContent()}
							style={{ height: bodyHeight() }}
							onContentHeight={(height) => heights.body.set(height)}
							onEndHidden={(isHidden) => hasMoreBelow.set(isHidden)}
						>
							{drawBody()}
						</ScrollRegion>
					}
				>
					<View
						testID="requestBody"
						class={classes().bodyContent()}
						onLayout={({ bounds }) => heights.body.set(bounds.size.height)}
					>
						{drawBody()}
					</View>
				</If>
			</If>
			<If when={permission() && room().goesOn && !isOutOfSight()}>
				{/* It keeps its place at the end, so that nothing moves while the person scrolls. */}
				<View
					testID="requestGoesOn"
					class={classes().more({ class: hasMoreBelow() ? undefined : "opacity-0" })}
					accessibilityElementsHidden={!hasMoreBelow()}
				>
					<Icon glyph={chevronDownIcon} size={14} class={classes().moreIcon()} />
					<Text maxFontSizeMultiplier={MOST_SCALE} class={classes().moreText()}>
						{goesOnText()}
					</Text>
				</View>
			</If>
			<If when={showsFoot()}>
				<View
					testID="requestFoot"
					class={classes().foot()}
					onLayout={({ bounds }) => {
						if (question()) place(() => heights.foot.set(bounds.size.height));
					}}
				>
					<If when={permission()}>
						{(asked) => (
							<PermissionAnswers
								label={title()}
								options={asked().options}
								height={room().foot}
								canAllow={!isOutOfSight()}
								onContentHeight={(height) => place(() => heights.foot.set(height))}
								onAnswer={(option) => answerPermission(asked(), option)}
							/>
						)}
					</If>
					<If when={question()}>
						{(asked) => (
							<QuestionFoot
								question={asked()}
								isLow={properties.maxHeight < LOW_CARD}
								draft={properties.requests.draftOf(asked())}
								onDraftChange={(draft: AnswerDraft) => properties.requests.setDraft(asked(), draft)}
								onAnswer={(answer) => answerQuestion(asked(), answer)}
							/>
						)}
					</If>
				</View>
			</If>
			<If when={isCovered()}>
				<View class={classes().cover()} />
			</If>
		</View>
	);
}

/** Whether the request does not wait any more. */
function isClosed({ reason }: RequestFailure): boolean {
	return reason === "permissionRequestNotPending" || reason === "questionNotPending";
}

/** Who gave the last answer, by the name that the client gave the host. */
function answeredText({ answeredElsewhere }: AttachedCard): string {
	const client = answeredElsewhere?.answeredBy?.name;

	return client ? t("request.answeredIn", { client }) : t("request.answeredElsewhere");
}
