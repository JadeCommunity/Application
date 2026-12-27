import type { PluginOff as Plugin } from "../../../plugins/switching";

import { Button } from "@jade/components/button";
import { Icon } from "@jade/components/icon";
import { powerOffIcon } from "@jade/icons";
import { announce, effect, Text, untracked, View } from "nsh";
import { t } from "nsh/i18n";

import { pluginOffClasses } from "./classes";

export type PluginOffProperties = Pick<Plugin, "name" | "isInFile"> & {
	/** The host turns it on, and looks for its agents. */
	isTurningOn: boolean;
	onTurnOn: () => void;
};

/** Says in the place of the composer why nobody can write in a session, with what turns its plugin on. */
export function PluginOff(properties: PluginOffProperties) {
	const classes = () => pluginOffClasses();
	const text = () =>
		t(properties.isInFile ? "pluginSwitch.sessionInFile" : "pluginSwitch.session", { plugin: properties.name });

	// A status with a name is one element for VoiceOver, which then never finds the button in it.
	effect(() => {
		untracked(() => announce(text()));
	});

	return (
		<View testID="pluginOff" class={classes().base()}>
			<Icon glyph={powerOffIcon} class={classes().icon()} />
			<Text class={classes().text()}>{text()}</Text>
			<If when={!properties.isInFile}>
				<Button
					// It is not disabled while the host does it, because that would take the focus of the keyboard away.
					label={t(properties.isTurningOn ? "pluginSwitch.turningOn" : "pluginSwitch.turnOn")}
					onPress={properties.onTurnOn}
				/>
			</If>
		</View>
	);
}
