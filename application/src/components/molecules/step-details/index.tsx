import type { Step } from "../../../sessions/transcript";
import type { ViewRef } from "nsh";

import { Button } from "@jade/components/button";
import { createScrollExtent } from "@jade/components/scroll-extent";
import { computed, List, Scroll, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { shortenPaths } from "../../../sessions/format";
import { OtherSessionsContext } from "../../other-sessions";
import { FormattedText } from "../formatted-text";
import { Change } from "./change";
import { stepDetailsClasses } from "./classes";
import { StepCommand } from "./command";
import { splitText } from "./lines";
import { readOutput } from "./output";

/** From this many characters on, an output is a list that draws only what is in sight. */
const LONG_OUTPUT = 8000;

type StepDetailsProperties = {
	step: Step;

	/** The whole of its title, when the line of the step does not show it or lets nobody select it. */
	title?: string;

	/** The folder of the project of the session. */
	folder?: string;

	/** The keyboard came to a high command, to the changes of a file, or to a block of code or a table in a thought. */
	onReach: (block: ViewRef) => void;
};

/**
 * What a step holds: its whole title or the command that it runs, and a thought, the output of a tool, the changes of files
 * or the way to the session that it started.
 */
export function StepDetails(properties: StepDetailsProperties) {
	const classes = () => stepDetailsClasses();
	const thought = () => (properties.step.kind === "thinking" ? properties.step.text : undefined);
	const changes = () => (properties.step.kind === "thinking" ? [] : properties.step.changes);
	const command = () => (properties.step.kind === "toolCall" ? properties.step.call.command : undefined);

	/** The words of the agent about the command. An uncut line that has them says them already. */
	const words = () => {
		const description = command()?.description;
		const isOnLine = properties.step.kind === "toolCall" && description === properties.step.call.title;

		return isOnLine && properties.title === undefined ? undefined : description;
	};

	const output = computed(() => readOutput(properties.step));
	const others = OtherSessionsContext();

	/** The session that the step started. What the tool said about it is for the agent, so that has no place beside it. */
	const startedSession = () => {
		const identifier = properties.step.kind === "toolCall" ? properties.step.call.startedSession : undefined;

		return identifier === undefined ? undefined : others.find(identifier);
	};

	return (
		<>
			<If
				when={command()}
				else={
					<If when={properties.title}>
						{(title) => (
							<View selectable testID="wholeTitle" class={classes().title()}>
								<Text class={classes().titleText()}>{title()}</Text>
							</View>
						)}
					</If>
				}
			>
				{(shown) => <StepCommand command={shown()} words={words()} onReach={properties.onReach} />}
			</If>
			<If when={thought()}>
				{(text) => <FormattedText text={text()} class={classes().thinking()} onReach={properties.onReach} />}
			</If>
			<Each of={changes()} key={(change) => change.identifier}>
				{(change) => (
					// The step names the only file that it changed.
					<Change
						change={change()}
						label={t("step.change", { path: shortenPaths(change().path, properties.folder) })}
						onReach={properties.onReach}
						path={changes().length > 1 ? shortenPaths(change().path, properties.folder) : undefined}
					/>
				)}
			</Each>
			<If when={startedSession()} else={<If when={output()}>{(text) => <Output text={text()} />}</If>}>
				{(session) => (
					<Button
						label={t("started.open")}
						class={classes().open()}
						onPress={() => others.open(session().identifier)}
					/>
				)}
			</If>
		</>
	);
}

type OutputProperties = {
	text: string;
};

function Output(properties: OutputProperties) {
	const classes = () => stepDetailsClasses();
	const isLong = computed(() => properties.text.length > LONG_OUTPUT);
	const extent = createScrollExtent("vertical");

	return (
		<View selectable class={classes().box()}>
			<If
				when={isLong()}
				else={
					<Scroll
						testID="output"
						scrollable={extent.scrollable()}
						class={classes().output()}
						onLayout={({ bounds }) => extent.setViewport(bounds.size)}
					>
						<View class={classes().outputContent()} onLayout={({ bounds }) => extent.setContent(bounds.size)}>
							<Text class={classes().outputText()}>{properties.text}</Text>
						</View>
					</Scroll>
				}
			>
				<List
					testID="output"
					each={splitText(properties.text)}
					keyExtractor={(_, index) => String(index)}
					estimatedItemSize={800}
					class={classes().longOutput()}
					contentClass={classes().longOutputContent()}
				>
					{(part) => <Text class={classes().outputText()}>{part()}</Text>}
				</List>
			</If>
		</View>
	);
}
