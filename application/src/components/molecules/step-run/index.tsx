import type { Chosen, Step as StepContent, StepForm } from "../../../sessions/transcript";
import type { ViewRef } from "nsh";

import { batch, computed, Text, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { formatCount } from "../../../sessions/format";
import { countEarlier, isOpened } from "../../../sessions/transcript";
import { OpeningArrow } from "../../atoms/opening-arrow";
import { Step } from "../step";
import { stepRunClasses } from "./classes";

type StepRunProperties = {
	/** What tells the run from the others. */
	identifier: string;
	steps: readonly StepContent[];

	/** The folder of the project of the session. */
	folder?: string;

	/** Whether the agent works on it now, so that a thought at its end is one that it still writes. */
	isGrowing: boolean;

	/** What the person chose for the steps, and for the runs whose first steps show. */
	chosen: Chosen;
	onChoose: (key: string, form: StepForm | undefined) => void;

	/** The focus came to a line of the run. */
	onReach: (line: ViewRef) => void;
};

/**
 * What the agent did between two messages, one line for each step. The first steps of a long run are behind a line of
 * their own, so that the run does not bury the answers around it.
 */
export function StepRun(properties: StepRunProperties) {
	let line: ViewRef | undefined;

	const isOpen = () => isOpened(properties.chosen, properties.identifier);
	const isWritten = (step: StepContent) =>
		properties.isGrowing && step.kind === "thinking" && step.key === properties.steps.at(-1)?.key;

	const classes = () => stepRunClasses();

	// The line stays where it is while the steps behind it show, also when the person opens one of them.
	const earlier = computed(() => countEarlier(properties.steps, isOpen() ? new Map() : properties.chosen));

	/** Shows the first steps, or puts them away. One that is open closes with them, because it would keep them in sight. */
	const toggleEarlier = () => {
		const wasOpen = isOpen();
		const closing = wasOpen ? properties.steps.slice(0, earlier()) : [];

		batch(() => {
			for (const { key } of closing) properties.onChoose(key, undefined);

			properties.onChoose(properties.identifier, wasOpen ? "closed" : "whole");
		});
	};

	const text = () => {
		const count = formatCount(earlier());
		const failed = properties.steps
			.slice(0, earlier())
			.filter((step) => step.kind === "toolCall" && step.call.status === "failed").length;

		return failed > 0
			? t("step.earlierWithFailures", { count, failed: formatCount(failed) })
			: t("step.earlier", { count });
	};

	return (
		<View class={classes().base()}>
			<If when={earlier() > 0}>
				<Button
					ref={(element) => (line = element)}
					expanded={isOpen()}
					class={classes().line()}
					onFocusIn={() => {
						if (line) properties.onReach(line);
					}}
					onPress={toggleEarlier}
				>
					<OpeningArrow isOpen={isOpen()} />
					<Text class={classes().text()}>{text()}</Text>
				</Button>
			</If>
			<Each of={properties.steps.slice(isOpen() ? 0 : earlier())} key={(step) => step.key}>
				{(step) => (
					<Step
						step={step()}
						folder={properties.folder}
						isWritten={isWritten(step())}
						chosen={properties.chosen.get(step().key)}
						onChoose={(form) => properties.onChoose(step().key, form)}
						onReach={properties.onReach}
					/>
				)}
			</Each>
		</View>
	);
}
