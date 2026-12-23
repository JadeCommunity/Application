import type { Setting as SettingOfPage } from "../../../settings/pages";
import type { ViewRef } from "nsh";

import { platform, signal, Text, View } from "nsh";

import { settingClasses } from "./classes";

type SettingProperties = {
	setting: SettingOfPage;
};

/** The row of a setting: what it is and what it does, with its control beside them on a desktop and below on a phone. */
export function Setting(properties: SettingProperties) {
	const description = signal<ViewRef | null>(null);
	const classes = () => settingClasses({ touch: !platform.desktop });
	const Control = properties.setting.control;

	return (
		<View class={classes().base()}>
			<View class={classes().texts()}>
				<Text class={classes().title()}>{properties.setting.title()}</Text>
				<Text ref={(text) => description.set(text)} class={classes().description()}>
					{properties.setting.description()}
				</Text>
			</View>
			<Control label={properties.setting.title()} describedBy={description()} />
		</View>
	);
}
