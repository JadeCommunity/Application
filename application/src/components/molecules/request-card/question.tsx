import type { AnswerDraft } from "../../../sessions/drafts";
import type { Question } from "../../../sessions/requests";
import type { HostAnswer } from "jade-client";

import { Button } from "@jade/components/button";
import { Field } from "@jade/components/field";
import { IconButton } from "@jade/components/icon-button";
import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { arrowUpIcon } from "@jade/icons";
import { Scroll, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { isWritten } from "../../../sessions/drafts";
import { requestCardClasses } from "./classes";

/** An option that answers with one press. */
type Answer = {
	key: string;
	title: string;
	detail?: string | null;
	answer: HostAnswer;
};

type QuestionInputProperties = {
	question: Question;
	draft: AnswerDraft;
	onDraftChange: (draft: AnswerDraft) => void;
	onAnswer: (answer: HostAnswer) => void;
};

/** The way to answer a question: one option, several, yes or no, or a text. */
export function QuestionInput(properties: QuestionInputProperties) {
	const choice = () => {
		const { input } = properties.question;

		return input.kind === "choice" ? input : undefined;
	};

	const text = () => {
		const { input } = properties.question;

		return input.kind === "text" ? input : undefined;
	};

	const answers = (): Answer[] | undefined => {
		const { input } = properties.question;

		if (input.kind === "confirmation")
			return [
				{ key: "yes", title: t("request.yes"), answer: { kind: "confirmation", confirmed: true } },
				{ key: "no", title: t("request.no"), answer: { kind: "confirmation", confirmed: false } },
			];

		if (input.kind !== "choice" || input.multiple) return undefined;

		return input.options.map(({ identifier, label, description }) => ({
			key: identifier,
			title: label,
			detail: description,
			answer: { kind: "choice", options: [identifier] },
		}));
	};

	const classes = () => requestCardClasses({ multiline: text()?.multiline });

	const toggle = (option: string, picked: boolean) => {
		const others = properties.draft.options.filter((candidate) => candidate !== option);

		properties.onDraftChange({ ...properties.draft, options: picked ? [...others, option] : others });
	};

	/** The picked options in the order of the question. */
	const sendOptions = () => {
		const options = choice()?.options.flatMap(({ identifier }) =>
			properties.draft.options.includes(identifier) ? [identifier] : [],
		);

		properties.onAnswer({ kind: "choice", options: options ?? [] });
	};

	const sendText = () => {
		if (isWritten(properties.draft.text)) properties.onAnswer({ kind: "text", text: properties.draft.text });
	};

	return (
		<>
			<If when={properties.question.input.kind === "unknown"}>
				<Text class={classes().noteText()}>{t("request.unknown")}</Text>
			</If>
			<If when={answers()}>
				{(offered) => (
					<Scroll fadingEdgeLength={16} class={classes().options()}>
						<SegmentedList label={properties.question.title}>
							<Each of={offered()} key={(option) => option.key}>
								{(option) => (
									<SegmentedListItem
										title={option().title}
										detail={option().detail ?? undefined}
										onPress={() => properties.onAnswer(option().answer)}
									/>
								)}
							</Each>
						</SegmentedList>
					</Scroll>
				)}
			</If>
			<If when={answers() ? undefined : choice()}>
				{(several) => (
					<>
						<Scroll fadingEdgeLength={16} class={classes().options()}>
							<SegmentedList label={properties.question.title}>
								<Each of={several().options} key={(option) => option.identifier}>
									{(option) => (
										<SegmentedListItem
											title={option().label}
											detail={option().description ?? undefined}
											checked={properties.draft.options.includes(option().identifier)}
											onChange={(picked) => toggle(option().identifier, picked)}
										/>
									)}
								</Each>
							</SegmentedList>
						</Scroll>
						<View class={classes().answers()}>
							<Button
								label={t("request.sendAnswer")}
								variant="primary"
								disabled={properties.draft.options.length === 0}
								onPress={sendOptions}
							/>
						</View>
					</>
				)}
			</If>
			<If when={text()}>
				{(input) => (
					<Field
						value={properties.draft.text}
						label={properties.question.title}
						placeholder={input().placeholder ?? t("request.answer")}
						testID="answer"
						class={classes().answer()}
						inputClass={classes().answerInput()}
						multiline={input().multiline}
						// What takes several lines is written as in an editor, where Return does not end it.
						returnStartsLine={input().multiline}
						end={
							<IconButton
								icon={arrowUpIcon}
								label={t("request.sendAnswer")}
								disabled={!isWritten(properties.draft.text)}
								onPress={sendText}
							/>
						}
						onChange={(next) => properties.onDraftChange({ ...properties.draft, text: next })}
						onSubmit={sendText}
					/>
				)}
			</If>
		</>
	);
}
