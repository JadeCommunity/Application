import type { CommandPart } from "../../../sessions/command-parts";

import { Icon } from "@jade/components/icon";
import { fileTextIcon } from "@jade/icons";
import { Text, View } from "nsh";

import { formatCount } from "../../../sessions/format";
import { commandPartsClasses } from "./classes";
import { nameFile } from "./look";

/** How many parts of a command show, before a number stands for the rest. */
const MOST_PARTS = 3;

type CommandPartsProperties = {
	parts: readonly CommandPart[];
	isOngoing?: boolean;
};

/** What a command runs, as a hint beside the words about it. It never stands in for the command, which the open step has. */
export function CommandParts(properties: CommandPartsProperties) {
	const classes = () => commandPartsClasses({ isOngoing: properties.isOngoing });

	return (
		<If when={properties.parts.length > 0}>
			<View testID="commandParts" class={classes().base()}>
				<Each of={properties.parts.slice(0, MOST_PARTS)} key={({ kind, name }) => `${kind}/${name}`}>
					{(part) => (
						<View class={classes().part()}>
							<If when={part().kind === "file"}>
								<Icon glyph={fileTextIcon} size={11} class={classes().icon()} />
							</If>
							<Text class={classes().name()}>{part().kind === "file" ? nameFile(part().name) : part().name}</Text>
						</View>
					)}
				</Each>
				<If when={properties.parts.length > MOST_PARTS}>
					<View class={classes().more()}>
						<Text class={classes().name()}>{`+${formatCount(properties.parts.length - MOST_PARTS)}`}</Text>
					</View>
				</If>
			</View>
		</If>
	);
}

type FileNameProperties = {
	path: string;
	isOngoing?: boolean;

	/** Whether the line around it has an icon already, which says the same. */
	isPlain?: boolean;
};

/** The file that a step is about. */
export function FileName(properties: FileNameProperties) {
	const classes = () => commandPartsClasses({ isOngoing: properties.isOngoing });

	return (
		<View testID="fileName" class={classes().file()}>
			<If when={!properties.isPlain}>
				<Icon glyph={fileTextIcon} size={11} class={classes().icon()} />
			</If>
			<Text class={classes().name()}>{nameFile(properties.path)}</Text>
		</View>
	);
}
