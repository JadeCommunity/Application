import type { Glyph } from "@jade/icons";

import { Icon } from "@jade/components/icon";
import { Text, View } from "nsh";

import { commandOptionClasses } from "./classes";

type CommandOptionProperties = {
	icon: Glyph;
	label: string;

	/** The keys that run it, as this system shows them. */
	keys?: string | null;
};

/** What the row of a command holds in the command center: its icon, what it does and its keys. */
export function CommandOption(properties: CommandOptionProperties) {
	const classes = () => commandOptionClasses();

	return (
		<View class={classes().base()}>
			<Icon glyph={properties.icon} />
			<Text class={classes().label()}>{properties.label}</Text>
			<Text class={classes().keys()}>{properties.keys ?? ""}</Text>
		</View>
	);
}
