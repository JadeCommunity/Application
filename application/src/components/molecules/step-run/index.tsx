import type { Step as StepContent } from "../../../sessions/transcript";
import type { ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { chevronRightIcon } from "@jade/icons";
import { batch, computed, Text, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { formatCount } from "../../../sessions/format";
import { countEarlier } from "../../../sessions/transcript";
import { Step } from "../step";
import { stepRunClasses } from "./classes";

type StepRunProperties = {
	/** What tells the run from the others. */
	identifier: string;
	steps: readonly StepContent[];

	/** The folder of the project of the session. */
	folder?: string;

	/** The keys of the steps that are open, and of the runs whose first steps show. */
	opened: ReadonlySet<string>;
	onToggle: (key: string) => void;

	/** The focus came to a line of the run. */
	onReach: (line: ViewRef) => void;
};

/**
 * What the agent did between two messages, one line for each step. The first steps of a long run are behind a line of
 * their own, so that the run does not bury the answers around it.
 */
export function StepRun(properties: StepRunProperties) {
	let line: ViewRef | undefined;

	const isOpen = () => properties.opened.has(properties.identifier);
	const classes = () => stepRunClasses({ isOpen: isOpen() });

	// The line stays where it is while the steps behind it show, also when the person opens one of them.
	const earlier = computed(() => countEarlier(properties.steps, isOpen() ? new Set() : properties.opened));

	/** Shows the first steps, or puts them away. One that is open closes with them, because it would keep them in sight. */
	const toggleEarlier = () => {
		const closing = isOpen()
			? properties.steps.slice(0, earlier()).filter((step) => properties.opened.has(step.key))
			: [];

		batch(() => {
			for (const { key } of closing) properties.onToggle(key);

			properties.onToggle(properties.identifier);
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
					<Icon glyph={chevronRightIcon} size={14} class={classes().chevron()} />
					<Text class={classes().text()}>{text()}</Text>
				</Button>
			</If>
			<Each of={properties.steps.slice(isOpen() ? 0 : earlier())} key={(step) => step.key}>
				{(step) => (
					<Step
						step={step()}
						folder={properties.folder}
						open={properties.opened.has(step().key)}
						onOpenChange={() => properties.onToggle(step().key)}
						onReach={properties.onReach}
					/>
				)}
			</Each>
		</View>
	);
}
