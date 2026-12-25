import type { AnswerDraft } from "../../../sessions/drafts";
import type { SessionRequests } from "../../../sessions/requests";
import type { AttachedCard } from "./card";
import type { Question, QuestionAnswer, RequestFailure } from "jade-client";
import type { ScrollRef } from "nsh";

import { Button } from "@jade/components/button";
import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { ScrollRegion } from "@jade/components/scroll-region";
import { SingleLine } from "@jade/components/single-line";
import { checkIcon, triangleAlertIcon, xIcon } from "@jade/icons";
import { announce, computed, signal, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { t } from "nsh/i18n";

import { explainReason } from "../../../sessions/failures";
import { OpeningArrow } from "../../atoms/opening-arrow";
import { FamilyToolsContext } from "../../family/context";
import { createItemPlaces } from "./body-height";
import { requestCardClasses } from "./classes";
import { PermissionDetails } from "./permission";
import { hasFoot, hasOnlyAnswers, hasOptions, QuestionFoot, QuestionOptions } from "./question";

type RequestCardProperties = {
	card: AttachedCard;
	requests: SessionRequests;

	/** The most that the card can take of the screen, in points. Its parts that can be long scroll. */
	maxHeight: number;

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

/** What the classes of the card take of its height, in points: its padding, and the space between two parts. */
const PADDING = 30;
const SPACE = 12;

/** A card with less than this shows only the start of a long title. */
const LOW_CARD = 260;

/** The most of a card that the answers to a permission take, which can be long. The rest is for what they allow. */
const ANSWERS_SHARE = 0.5;

/**
 * What the agent asks, with its answers. The title and the button that sends stay in sight, and what is between them scrolls.
 * It also says when another client gave the last answer.
 */
export function RequestCard(properties: RequestCardProperties) {
	const failure = signal<RequestFailure>();
	const isTitleCut = signal(false);
	const familyTools = FamilyToolsContext();
	const heights = { note: signal(0), asker: signal(0), title: signal(0), body: signal(0), foot: signal(0) };
	const places = createItemPlaces();
	let isSending = false;
	let body: ScrollRef | undefined;

	const classes = () => requestCardClasses({ low: properties.maxHeight < LOW_CARD });
	const request = () => properties.card.request;
	const count = () => properties.requests.pending.length;

	/** The session that asks, which the title of the card names when it is not the open one. */
	const asker = () => {
		const shown = request();

		return shown && properties.requests.askerOf?.(shown);
	};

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

	const title = () => {
		const asked = permission();

		return question()?.title ?? asked?.detail ?? t("request.permission");
	};

	const answerQuestion = (asked: Question, answer: QuestionAnswer) =>
		void send(() => properties.requests.answerQuestion(asked, answer));

	const hasBody = computed(() => {
		const asked = question();

		if (asked === undefined) return request() !== undefined;

		return Boolean(asked.detail) || hasOptions(asked) || isTitleCut() || failure() !== undefined;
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

	/** The body gets what the other parts leave of the card, each with the space after it. */
	const bodyRoom = computed(() => {
		const others = [heights.note(), asker() ? heights.asker() : 0, heights.title(), heights.foot()].filter(
			(height) => height > 0,
		);

		return properties.maxHeight - others.reduce((sum, height) => sum + height + SPACE, PADDING);
	});

	const bodyHeight = computed(() => (heights.body() === 0 ? undefined : places.fit(heights.body(), bodyRoom())));

	return (
		<View
			testID="request"
			role="group"
			accessibilityLabel={request() ? title() : answeredText(properties.card)}
			class={classes().base()}
			style={{ maxHeight: properties.maxHeight }}
			onTouchStart={() => {
				if (!properties.takesAnswers) properties.onEarlyPress();
			}}
		>
			<If when={properties.card.answeredElsewhere}>
				<View class={classes().note()} onLayout={({ bounds }) => heights.note.set(bounds.size.height)}>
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
			<If when={asker()}>
				{(session) => (
					<BaseButton
						testID="asker"
						accessibilityLabel={t("family.asks", { title: session().title })}
						class={classes().asker()}
						onLayout={({ bounds }) => heights.asker.set(bounds.size.height)}
						onPress={() => familyTools.open(session().identifier)}
					>
						<SingleLine text={session().title} class={classes().askerTitle()} onCutChange={() => {}} />
						<OpeningArrow isOpen={false} />
					</BaseButton>
				)}
			</If>
			<If when={request()}>
				<View class={classes().titleLine()} onLayout={({ bounds }) => heights.title.set(bounds.size.height)}>
					<View class={classes().dot()} />
					<Text
						class={classes().title()}
						// NSH gives the part of the text that it draws.
						onTextLayout={({ lines }) =>
							isTitleCut.set(withoutBlanks(lines.map((line) => line.text).join("")) !== withoutBlanks(title()))
						}
					>
						{title()}
					</Text>
					<If when={count() > 1}>
						<Text class={classes().position()}>{t("request.position", { position: 1, count: count() })}</Text>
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
			<If when={hasBody()}>
				<ScrollRegion
					ref={(scroll) => (body = scroll)}
					label={title()}
					testID="requestBody"
					class={classes().body()}
					contentClass={classes().bodyContent()}
					style={{ height: bodyHeight() }}
					onContentHeight={(height) => heights.body.set(height)}
				>
					<If when={failureText()}>
						{(text) => (
							<View class={classes().note()}>
								<Icon glyph={triangleAlertIcon} class={classes().failureIcon()} />
								<Text class={classes().failureText()}>{text()}</Text>
							</View>
						)}
					</If>
					<If when={isTitleCut()}>
						<Text class={classes().wholeTitle()}>{title()}</Text>
					</If>
					<If when={question()?.detail}>{(detail) => <Text class={classes().detail()}>{detail()}</Text>}</If>
					<If when={permission()}>{(asked) => <PermissionDetails request={asked()} room={bodyRoom()} />}</If>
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
				</ScrollRegion>
			</If>
			<If when={showsFoot()}>
				<View class={classes().foot()} onLayout={({ bounds }) => heights.foot.set(bounds.size.height)}>
					<If when={permission()}>
						{(asked) => (
							<ScrollRegion
								label={title()}
								testID="requestAnswers"
								class={classes().answersRegion()}
								contentClass={classes().answers()}
								style={{ maxHeight: ANSWERS_SHARE * properties.maxHeight }}
							>
								<Each of={asked().options} key={(option) => option.identifier}>
									{(option) => (
										<Button
											label={option().name}
											variant={option().kind === "allowOnce" ? "primary" : "secondary"}
											class={classes().answerButton()}
											onPress={() =>
												void send(() => properties.requests.answerPermission(asked(), option().identifier))
											}
										/>
									)}
								</Each>
							</ScrollRegion>
						)}
					</If>
					<If when={question()}>
						{(asked) => (
							<QuestionFoot
								question={asked()}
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

/** A text as it is read, however its lines are cut. */
function withoutBlanks(text: string): string {
	return text.replaceAll(/\s/g, "");
}

/** Who gave the last answer, by the name that the client gave the host. */
function answeredText({ answeredElsewhere }: AttachedCard): string {
	const client = answeredElsewhere?.answeredBy?.name;

	return client ? t("request.answeredIn", { client }) : t("request.answeredElsewhere");
}
