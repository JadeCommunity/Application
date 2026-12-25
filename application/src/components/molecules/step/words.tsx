import type { Description } from "./look";

import { SingleLine } from "@jade/components/single-line";
import { Text } from "nsh";

import { stepWordsClasses } from "./classes";
import { CommandParts, FileName } from "./command-parts";

type StepWordsProperties = {
	description: Description;

	/** Whether the agent does it now. */
	isOngoing: boolean;

	/** Whether an icon stands before it. */
	hasIcon?: boolean;

	/** Tells whether the line cuts the words or the command. */
	onCutChange: (isCut: boolean) => void;
};

/** What a step did: words with what a command runs, a verb with its file, or a command that the agent said nothing about. */
export function StepWords(properties: StepWordsProperties) {
	const classes = () => stepWordsClasses({ isOngoing: properties.isOngoing });

	return (
		<>
			<If when={properties.description.command}>
				{(command) => <SingleLine text={command()} class={classes().command()} onCutChange={properties.onCutChange} />}
			</If>
			<If when={properties.description.file === undefined ? properties.description.words : undefined}>
				{(words) => <SingleLine text={words()} class={classes().words()} onCutChange={properties.onCutChange} />}
			</If>
			<If when={properties.description.file}>
				{(path) => (
					<>
						<Text class={classes().verb()}>{properties.description.words}</Text>
						<FileName path={path()} isOngoing={properties.isOngoing} isPlain={properties.hasIcon} />
					</>
				)}
			</If>
			<CommandParts parts={properties.description.parts} isOngoing={properties.isOngoing} />
		</>
	);
}
