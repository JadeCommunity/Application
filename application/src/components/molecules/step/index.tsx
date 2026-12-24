import type { Step as StepContent } from "../../../sessions/transcript";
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
import { stepClasses } from "./classes";
import { iconOf, stateOf, titleOf } from "./look";

type StepProperties = {
	step: StepContent;

	/** The folder of the project of the session. */
	folder?: string;

	open: boolean;
	onOpenChange: () => void;

	/** The focus came to the line. */
	onReach: (line: ViewRef) => void;
};

/** Something that the agent did, on one line that opens: what it thought, or a tool call with what came of it. */
export function Step(properties: StepProperties) {
	let line: ViewRef | undefined;

	const isCut = signal(false);
	const title = () => titleOf(properties.step, properties.folder);
	const opens = computed(() => hasDetails(properties.step));
	const state = () => stateOf(properties.step);
	const status = () => (properties.step.kind === "toolCall" ? properties.step.call.status : undefined);

	const lines = computed(() => (properties.step.kind === "thinking" ? undefined : countLines(properties.step.changes)));

	const classes = () =>
		stepClasses({
			isRunning: status() === "running",
			hasFailed: status() === "failed",
			opens: opens(),
		});

	const label = () => {
		const shown = state();

		return shown ? t("step.label", { title: title(), state: shown }) : title();
	};

	const whole = () => <Tooltip label={title()} align="start" disabled={!isCut()} class={classes().whole()} />;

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
					expanded={properties.open}
					accessibilityLabel={label()}
					tooltip={whole()}
					class={classes().line()}
					onFocusIn={() => {
						if (line) properties.onReach(line);
					}}
					onPress={properties.onOpenChange}
				>
					{content()}
					<OpeningArrow isOpen={properties.open} />
				</Button>
			</If>
			<If when={properties.open}>
				<View class={classes().details()}>
					<StepDetails step={properties.step} folder={properties.folder} />
				</View>
			</If>
		</View>
	);
}
