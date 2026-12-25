import type { Step as StepContent, StepForm } from "../../../sessions/transcript";
import type { ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { computed, signal, Text, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { formatCount } from "../../../sessions/format";
import { OpeningArrow } from "../../atoms/opening-arrow";
import { StepDetails } from "../step-details";
import { countLines } from "../step-details/lines";
import { hasDetails } from "../step-details/output";
import { ThoughtExcerpt } from "../thought-excerpt";
import { createShowing } from "../thought-excerpt/showing";
import { stepClasses } from "./classes";
import { iconOf, stateOf, titleOf, wholeTitleOf } from "./look";
import { createWaiting } from "./waiting";

type StepProperties = {
	step: StepContent;

	/** The folder of the project of the session. */
	folder?: string;

	/** Whether it is a thought that the agent writes now. */
	isWritten: boolean;

	/** The form that the person chose for it, if they did. */
	chosen?: StepForm;

	/** The person chose a form, or left the step to take its own. */
	onChoose: (form: StepForm | undefined) => void;

	/** The focus came to the line. */
	onReach: (line: ViewRef) => void;
};

/**
 * Something that the agent did, on one line that opens: what it thought, or a tool call with what came of it. A thought
 * shows its last lines by itself while the agent writes it, until the person opens or closes it.
 */
export function Step(properties: StepProperties) {
	let line: ViewRef | undefined;

	const isCut = signal(false);
	const isWaiting = createWaiting(() => properties.step);
	const title = () => titleOf(properties.step, properties.folder, properties.isWritten);
	const thought = () => (properties.step.kind === "thinking" ? properties.step.text : "");
	const showsExcerpt = createShowing(thought, () => properties.isWritten);
	const form = (): StepForm => properties.chosen ?? (showsExcerpt() ? "excerpt" : "closed");
	const wholeTitle = () => wholeTitleOf(properties.step, properties.folder, isCut());
	const opens = computed(() => hasDetails(properties.step) || wholeTitle() !== undefined);
	const state = () => stateOf(properties.step);
	const status = () => (properties.step.kind === "toolCall" ? properties.step.call.status : undefined);

	const lines = computed(() => (properties.step.kind === "thinking" ? undefined : countLines(properties.step.changes)));

	const classes = () =>
		stepClasses({
			isRunning: status() === "running" || properties.isWritten,
			hasFailed: status() === "failed",
			opens: opens(),
			isWaiting: isWaiting(),
		});

	const label = () => {
		const shown = state();

		return shown ? t("step.label", { title: title(), state: shown }) : title();
	};

	// An open step has the whole title under its line, which the tooltip would cover.
	const whole = () => (
		<Tooltip label={title()} align="start" disabled={!isCut() || form() === "whole"} class={classes().whole()} />
	);

	const content = () => (
		<>
			<Icon glyph={iconOf(properties.step)} size={14} class={classes().icon()} />
			<SingleLine text={title()} class={classes().title()} onCutChange={(cut) => isCut.set(cut)} />
			<If when={lines()?.added}>{(count) => <Text class={classes().added()}>{`+${formatCount(count())}`}</Text>}</If>
			<If when={lines()?.removed}>
				{(count) => <Text class={classes().removed()}>{`−${formatCount(count())}`}</Text>}
			</If>
			<If when={state()}>{(text) => <Text class={classes().state()}>{text()}</Text>}</If>
		</>
	);

	return (
		<View class={classes().base()}>
			<If
				when={opens()}
				else={
					<View accessible accessibilityLabel={label()} tooltip={whole()} class={classes().line()}>
						{content()}
					</View>
				}
			>
				<Button
					ref={(element) => (line = element)}
					expanded={form() !== "closed"}
					accessibilityLabel={label()}
					tooltip={whole()}
					class={classes().line()}
					onFocusIn={() => {
						if (line) properties.onReach(line);
					}}
					onPress={() => properties.onChoose(form() === "closed" ? "whole" : "closed")}
				>
					{content()}
					<OpeningArrow isOpen={form() !== "closed"} />
				</Button>
			</If>
			<If when={properties.step.kind === "thinking"}>
				<ThoughtExcerpt
					text={thought()}
					open={form() === "excerpt"}
					isWritten={properties.isWritten}
					onHoldChange={(isHeld) => properties.onChoose(isHeld ? "excerpt" : undefined)}
				/>
			</If>
			<If when={form() === "whole"}>
				<View class={classes().details()}>
					<StepDetails
						step={properties.step}
						title={wholeTitle()}
						folder={properties.folder}
						onReach={properties.onReach}
					/>
				</View>
			</If>
		</View>
	);
}
