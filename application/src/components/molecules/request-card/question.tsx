import type { AnswerDraft } from "../../../sessions/drafts";
import type { Question } from "../../../sessions/requests";
import type { HostAnswer } from "jade-client";

import { Button } from "@jade/components/button";
import { Field } from "@jade/components/field";
import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { arrowUpIcon, pencilIcon } from "@jade/icons";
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

/** The way to answer a question: one option, several, yes or no, or a text, which can also go with options. */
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

	const write = (next: string) => properties.onDraftChange({ ...properties.draft, text: next });
	const hasText = () => isWritten(properties.draft.text);

	/** The picked options in the order of the question, with what the person wrote beside them. */
	const sendSeveral = () => {
		const options = choice()?.options.flatMap(({ identifier }) =>
			properties.draft.options.includes(identifier) ? [identifier] : [],
		);

		properties.onAnswer({
			kind: "choice",
			options: options ?? [],
			text: hasText() ? properties.draft.text : undefined,
		});
	};

	const sendOwnAnswer = () => {
		if (hasText()) properties.onAnswer({ kind: "choice", options: [], text: properties.draft.text });
	};

	const sendText = () => {
		if (hasText()) properties.onAnswer({ kind: "text", text: properties.draft.text });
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
							<If when={choice()?.takesText}>
								<OwnAnswer text={properties.draft.text} onChange={write} onSend={sendOwnAnswer} />
							</If>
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
								<If when={several().takesText}>
									<OwnAnswer text={properties.draft.text} onChange={write} />
								</If>
							</SegmentedList>
						</Scroll>
						<View class={classes().answers()}>
							<Button
								label={t("request.sendAnswer")}
								variant="primary"
								disabled={properties.draft.options.length === 0 && !hasText()}
								onPress={sendSeveral}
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
							<IconButton icon={arrowUpIcon} label={t("request.sendAnswer")} disabled={!hasText()} onPress={sendText} />
						}
						onChange={write}
						onSubmit={sendText}
					/>
				)}
			</If>
		</>
	);
}

type OwnAnswerProperties = {
	text: string;
	onChange: (text: string) => void;

	/** Sends the text alone. Without it the text goes with the options that the person picked, by the button for both. */
	onSend?: () => void;
};

/**
 * The last item of a list of options, where the person answers in their own words. It is a row with a field, because an
 * item that is pressed holds no other control.
 */
function OwnAnswer(properties: OwnAnswerProperties) {
	const classes = () => requestCardClasses();

	return (
		<SegmentedListItem
			testID="ownAnswer"
			class={classes().ownAnswer()}
			title={t("request.ownAnswer")}
			leading={properties.onSend ? undefined : <Icon glyph={pencilIcon} size={16} class={classes().ownAnswerIcon()} />}
		>
			<Field
				value={properties.text}
				label={t("request.ownAnswer")}
				placeholder={t("request.answer")}
				class={classes().answer()}
				inputClass={classes().answerInput()}
				multiline
				// Where the text goes with options, Return sends nothing before the person has picked them all.
				returnStartsLine={!properties.onSend}
				end={
					properties.onSend && (
						<IconButton
							icon={arrowUpIcon}
							label={t("request.sendAnswer")}
							disabled={!isWritten(properties.text)}
							onPress={() => properties.onSend?.()}
						/>
					)
				}
				onChange={properties.onChange}
				onSubmit={properties.onSend}
			/>
		</SegmentedListItem>
	);
}
