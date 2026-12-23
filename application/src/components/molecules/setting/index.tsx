import type { JSX } from "nsh";

import { platform, Text, View } from "nsh";

import { settingClasses } from "./classes";

type SettingProperties = {
	/** What the setting is about. Its control says the same to screen readers. */
	label: string;

	/** The control that changes it. */
	children: JSX.Element;
};

/** One setting: its name and its control, side by side on a desktop and one above the other on a phone. */
export function Setting(properties: SettingProperties) {
	const classes = () => settingClasses({ touch: !platform.desktop });

	return (
		<View class={classes().base()}>
			<Text class={classes().label()}>{properties.label}</Text>
			{properties.children}
		</View>
	);
}
