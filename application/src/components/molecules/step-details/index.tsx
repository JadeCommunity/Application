import type { FileChange, Step } from "../../../sessions/transcript";

import { computed, List, Scroll, Text, View } from "nsh";
import { DiffView, TextView } from "nsh/base";
import { t } from "nsh/i18n";

import { shortenPaths } from "../../../sessions/format";
import { stepDetailsClasses } from "./classes";
import { splitText } from "./lines";

/** From this many characters on, an output is a list that draws only what is in sight. */
const LONG_OUTPUT = 8000;

type StepDetailsProperties = {
	step: Step;

	/** The folder of the project of the session. */
	folder?: string;
};

/** What a step holds: a thought, the output of a tool, or the changes of files that it made. */
export function StepDetails(properties: StepDetailsProperties) {
	const classes = () => stepDetailsClasses();
	const thought = () => (properties.step.kind === "thinking" ? properties.step.text : undefined);
	const changes = () => (properties.step.kind === "thinking" ? [] : properties.step.changes);

	/** The output of a tool. That of an edit only says that it was done, which its changes show. */
	const output = computed(() => {
		if (properties.step.kind !== "toolCall") return "";

		const { status, blocks } = properties.step.call;

		if (changes().length > 0 && status === "completed") return "";

		return blocks
			.map((block) => block.text)
			.join("\n")
			.trimEnd();
	});

	const emptyText = () => {
		if (thought() !== undefined || changes().length > 0 || output() !== "") return undefined;

		const isOver = properties.step.kind === "toolCall" && !["pending", "running"].includes(properties.step.call.status);

		return t(isOver ? "step.withoutOutput" : "step.waitsForOutput");
	};

	return (
		<>
			<If when={thought()}>
				{(text) => (
					<TextView markdown={text()} options={{ preserveLineBreaks: true }} selectable class={classes().thinking()} />
				)}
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
			<If when={emptyText()}>{(text) => <Text class={classes().empty()}>{text()}</Text>}</If>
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
					fontSize={12}
					class={classes().changes()}
				/>
			</View>
		</>
	);
}
