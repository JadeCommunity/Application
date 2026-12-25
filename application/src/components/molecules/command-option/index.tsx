import type { Glyph } from "@jade/icons";

import { Icon } from "@jade/components/icon";
import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { signal, Text, View } from "nsh";

import { commandOptionClasses } from "./classes";

type CommandOptionProperties = {
	icon: Glyph;
	label: string;

	/** The keys that run it, as this system shows them. */
	keys?: string | null;
};

/** What the row of a command holds in the command center: its icon, what it does and its keys. A tooltip shows a cut name in full. */
export function CommandOption(properties: CommandOptionProperties) {
	const classes = () => commandOptionClasses();
	const isCut = signal(false);

	return (
		<View
			class={classes().base()}
			tooltip={<Tooltip align="start" label={properties.label} disabled={!isCut()} class={classes().whole()} />}
		>
			<Icon glyph={properties.icon} />
			<SingleLine text={properties.label} class={classes().label()} onCutChange={(cut) => isCut.set(cut)} />
			<Text class={classes().keys()}>{properties.keys ?? ""}</Text>
		</View>
	);
}
