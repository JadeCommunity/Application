import type { PermissionRequest, Question, QuestionAnswer } from "../../../sessions/control-source";
import type { AnswerDraft } from "../../../sessions/drafts";
import type { SessionRequests } from "../../../sessions/requests";
import type { AttachedCard } from "./card";

import { Button } from "@jade/components/button";
import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { checkIcon, triangleAlertIcon, xIcon } from "@jade/icons";
import { announce, Scroll, signal, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { requestCardClasses } from "./classes";
import { QuestionInput } from "./question";

type RequestCardProperties = {
	card: AttachedCard;
	requests: SessionRequests;

	/** The most that the card can take of the screen, in points. Its parts that can be long scroll. */
	maxHeight: number;

	/** The person gave an answer, which is on its way. */
	onAnswer: () => void;

	/** The answer did not reach the agent, and the card stays. */
	onFailure: () => void;

	/** The person closes what the card says once there is nothing to answer. */
	onClose: () => void;
};

/**
 * What the agent asks, with its answers. The title and the answers stay in sight, and what is long between them scrolls.
 * It also says when another client gave the last answer.
 */
export function RequestCard(properties: RequestCardProperties) {
	const hasFailed = signal(false);
	let isSending = false;

	const classes = () => requestCardClasses();
	const request = () => properties.card.request;
	const count = () => properties.requests.pending.length;

	const send = async (answer: () => Promise<void>) => {
		// A second press while the first answer is on its way answers nothing more.
		if (isSending) return;

		isSending = true;
		hasFailed.set(false);
		properties.onAnswer();

		try {
			await answer();
		} catch {
			// The request can be gone all the same, when another client was faster.
			const isWaiting = properties.requests.pending.some(({ identifier }) => identifier === request()?.identifier);

			if (!isWaiting) return;

			hasFailed.set(true);
			announce(t("request.failed"));
			properties.onFailure();
		} finally {
			isSending = false;
		}
	};

	const permission = () => {
		const shown = request();

		return shown?.kind === "permission" ? shown : undefined;
	};

	const question = () => {
		const shown = request();

		return shown?.kind === "question" ? shown : undefined;
	};

	const title = () => question()?.title ?? permission()?.toolCall?.title ?? t("request.permission");
	const answerQuestion = (asked: Question, answer: QuestionAnswer) =>
		void send(() => properties.requests.answerQuestion(asked, answer));

	return (
		<View
			testID="request"
			role="group"
			accessibilityLabel={request() ? title() : answeredText(properties.card)}
			class={classes().base()}
			style={{ maxHeight: properties.maxHeight }}
		>
			<If when={properties.card.answeredElsewhere}>
				<View class={classes().note()}>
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
				<View class={classes().heading()}>
					<View class={classes().titleLine()}>
						<View class={classes().dot()} />
						<Text class={classes().title()}>{title()}</Text>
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
					<If when={question()?.detail}>{(detail) => <Text class={classes().detail()}>{detail()}</Text>}</If>
				</View>
			</If>
			<If when={permission()}>
				{(asked) => (
					<Permission
						request={asked()}
						onAnswer={(option) => void send(() => properties.requests.answerPermission(asked(), option))}
					/>
				)}
			</If>
			<If when={question()}>
				{(asked) => (
					<QuestionInput
						question={asked()}
						draft={properties.requests.draftOf(asked())}
						onDraftChange={(draft: AnswerDraft) => properties.requests.setDraft(asked(), draft)}
						onAnswer={(answer) => answerQuestion(asked(), answer)}
					/>
				)}
			</If>
			<If when={hasFailed()}>
				<View class={classes().note()}>
					<Icon glyph={triangleAlertIcon} class={classes().failureIcon()} />
					<Text class={classes().failureText()}>{t("request.failed")}</Text>
				</View>
			</If>
		</View>
	);
}

/** Who gave the last answer, by the name that the client gave the host. */
function answeredText({ answeredElsewhere }: AttachedCard): string {
	const client = answeredElsewhere?.answeredBy.name;

	return client ? t("request.answeredIn", { client }) : t("request.answeredElsewhere");
}

type PermissionProperties = {
	request: PermissionRequest;
	onAnswer: (option: string) => void;
};

/** What the agent wants to do, in full, with the answers that it offers in its order. */
function Permission(properties: PermissionProperties) {
	const classes = () => requestCardClasses();

	return (
		<>
			<Scroll fadingEdgeLength={12} class={classes().command()} contentClass={classes().commandContent()}>
				<Text accessibilityLabel={properties.request.title} class={classes().commandText()}>
					{keepFlagsWhole(properties.request.title)}
				</Text>
			</Scroll>
			<View class={classes().answers()}>
				<Each of={properties.request.options} key={(option) => option.identifier}>
					{(option) => (
						<Button
							label={option().name}
							variant={option().kind === "allowOnce" ? "primary" : "secondary"}
							onPress={() => properties.onAnswer(option().identifier)}
						/>
					)}
				</Each>
			</View>
		</>
	);
}

/**
 * NSH 0.10.1 wraps a line after a hyphen, which leaves the `--` of a flag alone at its end. A word joiner forbids that.
 * It would also be in what the person copies, so the text cannot be selected.
 */
function keepFlagsWhole(command: string): string {
	return command.replaceAll("-", "-\u2060");
}
