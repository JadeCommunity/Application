import type { AnswerDraft } from "../../../sessions/drafts";
import type { ItemPlaces } from "./body-height";
import type { Question, QuestionAnswer } from "jade-client";
import type { Bounds } from "nsh";

import { Button } from "@jade/components/button";
import { Field } from "@jade/components/field";
import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { arrowUpIcon, pencilIcon } from "@jade/icons";
import { Text } from "nsh";
import { t } from "nsh/i18n";

import { isOneOf } from "../../../host/known";
import { isWritten } from "../../../sessions/drafts";
import { requestCardClasses } from "./classes";

/** An option that answers with one press. */
type Answer = {
	key: string;
	title: string;
	detail?: string;
	answer: QuestionAnswer;
};

type QuestionProperties = {
	question: Question;
	draft: AnswerDraft;
	onDraftChange: (draft: AnswerDraft) => void;
	onAnswer: (answer: QuestionAnswer) => void;
};

type QuestionOptionsProperties = QuestionProperties & {
	/** Takes the place of each option. */
	places: ItemPlaces;
};

type QuestionFootProperties = QuestionProperties & {
	/** The card is low, so a long answer scrolls sooner. */
	isLow: boolean;
};

/** The ways to answer that have a control here. A question with another can only be dismissed. */
const KNOWN_INPUTS = ["choice", "confirmation", "text"] as const;

/** The place of the own answer among the options, which have the identifiers of the agent. */
const OWN_ANSWER = "own answer";

/** Whether a question has something to pick, or says why it cannot be answered here. */
export function hasOptions({ input }: Question): boolean {
	return input.type !== "text";
}

/** Whether a question has something under what the person picks. */
export function hasFoot({ input }: Question): boolean {
	return input.type === "text" || (input.type === "choice" && input.multiple);
}

function choiceOf({ input }: Question) {
	return input.type === "choice" ? input : undefined;
}

/** Whether a question has nothing to pick or to write, and a press on any of its options answers it. */
export function hasOnlyAnswers(question: Question): boolean {
	return answersOf(question) !== undefined && choiceOf(question)?.takesText !== true;
}

/** The options that answer with one press, when the question takes one of them. */
function answersOf({ input }: Question): Answer[] | undefined {
	if (input.type === "confirmation")
		return [
			{ key: "yes", title: t("request.yes"), answer: { type: "confirmation", confirmed: true } },
			{ key: "no", title: t("request.no"), answer: { type: "confirmation", confirmed: false } },
		];

	if (input.type !== "choice" || input.multiple) return undefined;

	return input.options.map(({ identifier, label, description }) => ({
		key: identifier,
		title: label,
		detail: description,
		answer: { type: "choice", options: [identifier] },
	}));
}

/** What the person picks to answer a question: one option, several, or yes or no. A text of their own can stand under them. */
export function QuestionOptions(properties: QuestionOptionsProperties) {
	const classes = () => requestCardClasses();
	const choice = () => choiceOf(properties.question);
	const answers = () => answersOf(properties.question);
	const place = (key: string) => (bounds: Bounds) => properties.places.placeItem(key, bounds);

	const toggle = (option: string, picked: boolean) => {
		const others = properties.draft.options.filter((candidate) => candidate !== option);

		properties.onDraftChange({ ...properties.draft, options: picked ? [...others, option] : others });
	};

	const write = (text: string) => properties.onDraftChange({ ...properties.draft, text });

	const sendOwnAnswer = () => {
		const { text } = properties.draft;

		if (isWritten(text)) properties.onAnswer({ type: "choice", options: [], text });
	};

	return (
		<>
			<If when={!isOneOf(KNOWN_INPUTS, properties.question.input.type)}>
				<Text class={classes().detail()}>{t("request.unknown")}</Text>
			</If>
			<If when={answers()}>
				{(offered) => (
					<SegmentedList label={properties.question.title} onPlace={properties.places.placeList}>
						<Each of={offered()} key={(option) => option.key}>
							{(option) => (
								<SegmentedListItem
									title={option().title}
									detail={option().detail}
									onPlace={place(option().key)}
									onPress={() => properties.onAnswer(option().answer)}
								/>
							)}
						</Each>
						<If when={choice()?.takesText}>
							<OwnAnswer
								text={properties.draft.text}
								onPlace={place(OWN_ANSWER)}
								onChange={write}
								onSend={sendOwnAnswer}
							/>
						</If>
					</SegmentedList>
				)}
			</If>
			<If when={answers() ? undefined : choice()}>
				{(several) => (
					<SegmentedList label={properties.question.title} onPlace={properties.places.placeList}>
						<Each of={several().options} key={(option) => option.identifier}>
							{(option) => (
								<SegmentedListItem
									title={option().label}
									detail={option().description}
									checked={properties.draft.options.includes(option().identifier)}
									onPlace={place(option().identifier)}
									onChange={(picked) => toggle(option().identifier, picked)}
								/>
							)}
						</Each>
						<If when={several().takesText}>
							<OwnAnswer text={properties.draft.text} onPlace={place(OWN_ANSWER)} onChange={write} />
						</If>
					</SegmentedList>
				)}
			</If>
		</>
	);
}

/** What stays in sight under the options: the button that sends several of them, or the field of a question for a text. */
export function QuestionFoot(properties: QuestionFootProperties) {
	const several = () => {
		const choice = choiceOf(properties.question);

		return choice?.multiple ? choice : undefined;
	};

	const input = () => {
		const { input: asked } = properties.question;

		return asked.type === "text" ? asked : undefined;
	};

	const lines = () => (input()?.multiline ? (properties.isLow ? "two" : "five") : undefined);
	const classes = () => requestCardClasses({ lines: lines() });
	const hasText = () => isWritten(properties.draft.text);

	/** The picked options in the order of the question, with what the person wrote beside them. */
	const sendSeveral = () => {
		const options = several()?.options.flatMap(({ identifier }) =>
			properties.draft.options.includes(identifier) ? [identifier] : [],
		);

		properties.onAnswer({
			type: "choice",
			options: options ?? [],
			text: hasText() ? properties.draft.text : undefined,
		});
	};

	const sendText = () => {
		if (hasText()) properties.onAnswer({ type: "text", text: properties.draft.text });
	};

	return (
		<>
			<If when={several()}>
				<Button
					label={t("request.sendAnswer")}
					variant="primary"
					disabled={properties.draft.options.length === 0 && !hasText()}
					class={classes().send()}
					onPress={sendSeveral}
				/>
			</If>
			<If when={input()}>
				{(asked) => (
					<Field
						value={properties.draft.text}
						label={properties.question.title}
						placeholder={asked().placeholder ?? t("request.answer")}
						testID="answer"
						class={classes().answer()}
						inputClass={classes().answerInput()}
						multiline={asked().multiline}
						// What takes several lines is written as in an editor, where Return does not end it.
						returnStartsLine={asked().multiline}
						end={
							<IconButton icon={arrowUpIcon} label={t("request.sendAnswer")} disabled={!hasText()} onPress={sendText} />
						}
						onChange={(text) => properties.onDraftChange({ ...properties.draft, text })}
						onSubmit={sendText}
					/>
				)}
			</If>
		</>
	);
}

type OwnAnswerProperties = {
	text: string;
	onPlace: (bounds: Bounds) => void;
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
			onPlace={properties.onPlace}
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
