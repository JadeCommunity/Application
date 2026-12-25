import type { ToolCallCommand } from "jade-client";
import type { ViewRef } from "nsh";

import { ScrollRegion } from "@jade/components/scroll-region";
import { Text, View } from "nsh";
import { t } from "nsh/i18n";

import { formatCount } from "../../../sessions/format";
import { boxHeight } from "./box-height";
import { stepDetailsClasses } from "./classes";

/** The most height of a command, in points, which is that of an output. */
const COMMAND_HEIGHT = 320;

type StepCommandProperties = {
	command: ToolCallCommand;

	/** What the agent says about it, when the line of the step does not show all of that. */
	words?: string;

	/** The keyboard came to a command that scrolls. */
	onReach: (block: ViewRef) => void;
};

/**
 * The command that a tool call runs, with its own lines, as text that the person can select and copy. It is one text and no
 * list of parts, as a long output is, so that a copy has every line as it was. A high one scrolls by itself.
 */
export function StepCommand(properties: StepCommandProperties) {
	let block: ViewRef | undefined;

	const classes = () => stepDetailsClasses();

	return (
		<>
			<If when={properties.words}>
				{(words) => (
					<View selectable testID="commandWords">
						<Text class={classes().words()}>{words()}</Text>
					</View>
				)}
			</If>
			<View ref={(element) => (block = element)} onFocusIn={() => block && properties.onReach(block)}>
				<ScrollRegion
					label={t("step.command")}
					testID="command"
					class={classes().command()}
					contentClass={classes().commandContent()}
					style={{ maxHeight: boxHeight(COMMAND_HEIGHT) }}
				>
					<View selectable>
						<Text class={classes().commandText()}>{properties.command.text.trimEnd()}</Text>
					</View>
				</ScrollRegion>
			</View>
			<If when={properties.command.charactersLeftOut}>
				{(characters) => (
					<Text class={classes().words()}>{t("step.commandCut", { characters: formatCount(characters()) })}</Text>
				)}
			</If>
		</>
	);
}
