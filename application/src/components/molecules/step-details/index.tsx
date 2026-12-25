import type { FileChange, Step } from "../../../sessions/transcript";
import type { ViewRef } from "nsh";

import { computed, List, Scroll, Text, View } from "nsh";
import { DiffView } from "nsh/base";

import { shortenPaths } from "../../../sessions/format";
import { FormattedText } from "../formatted-text";
import { stepDetailsClasses } from "./classes";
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

	/** The keyboard came to a block of code or to a table in a thought. */
	onReach: (block: ViewRef) => void;
};

/** What a step holds: its whole title, such as a command, and a thought, the output of a tool or the changes of files. */
export function StepDetails(properties: StepDetailsProperties) {
	const classes = () => stepDetailsClasses();
	const thought = () => (properties.step.kind === "thinking" ? properties.step.text : undefined);
	const changes = () => (properties.step.kind === "thinking" ? [] : properties.step.changes);

	const output = computed(() => readOutput(properties.step));

	return (
		<>
			<If when={properties.title}>
				{(title) => (
					<View selectable testID="wholeTitle" class={classes().title()}>
						<Text class={classes().titleText()}>{title()}</Text>
					</View>
				)}
			</If>
			<If when={thought()}>
				{(text) => <FormattedText text={text()} class={classes().thinking()} onReach={properties.onReach} />}
			</If>
			<Each of={changes()} key={(change) => change.identifier}>
				{(change) => (
					// The step names the only file that it changed.
					<Change
						change={change()}
						path={changes().length > 1 ? shortenPaths(change().path, properties.folder) : undefined}
					/>
				)}
			</Each>
			<If when={output()}>{(text) => <Output text={text()} />}</If>
		</>
	);
}

type OutputProperties = {
	text: string;
};

function Output(properties: OutputProperties) {
	const classes = () => stepDetailsClasses();
	const isLong = computed(() => properties.text.length > LONG_OUTPUT);

	return (
		<View selectable class={classes().box()}>
			<If
				when={isLong()}
				else={
					<Scroll testID="output" class={classes().output()} contentClass={classes().outputContent()}>
						<Text class={classes().outputText()}>{properties.text}</Text>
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

type ChangeProperties = {
	change: FileChange;

	/** The path to show over it. */
	path?: string;
};

function Change(properties: ChangeProperties) {
	const classes = () => stepDetailsClasses();

	return (
		<>
			<If when={properties.path}>{(path) => <Text class={classes().path()}>{path()}</Text>}</If>
			<View class={classes().box()}>
				<DiffView
					testID="change"
					oldValue={properties.change.oldText ?? ""}
					newValue={properties.change.newText}
					language={properties.change.path}
					layout="unified"
					// A sign before each changed line, because its color alone does not say what it is to everyone.
					indicators="classic"
					fontSize={12}
					class={classes().changes()}
				/>
			</View>
		</>
	);
}
