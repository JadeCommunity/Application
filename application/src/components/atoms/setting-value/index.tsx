import { platform, Text } from "nsh";

import { settingValueClasses } from "./classes";

type SettingValueProperties = {
	text: string;
};

/** The value of a setting that has nothing to choose from, in the place of its control. */
export function SettingValue(properties: SettingValueProperties) {
	const classes = () => settingValueClasses({ touch: !platform.desktop });

	return <Text class={classes().base()}>{properties.text}</Text>;
}
