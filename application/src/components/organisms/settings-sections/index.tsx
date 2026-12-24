import type { SettingsSection } from "../../../settings/pages";

import { SegmentedList } from "@jade/components/segmented-list";
import { platform, Text, View } from "nsh";

import { Setting } from "../../molecules/setting";
import { settingsSectionsClasses } from "./classes";

type SettingsSectionsProperties = {
	sections: readonly SettingsSection[];
};

/** The content of a page of the settings: each section with its heading and, under it, its settings as one segmented list. */
export function SettingsSections(properties: SettingsSectionsProperties) {
	const classes = () => settingsSectionsClasses({ touch: !platform.desktop });

	return (
		<View class={classes().base()}>
			<Each of={properties.sections}>
				{(section) => (
					<View class={classes().section()}>
						<Text role="header" accessibilityLevel={2} class={classes().title()}>
							{section().title()}
						</Text>
						<SegmentedList>
							<Each of={section().settings}>{(setting) => <Setting setting={setting()} />}</Each>
						</SegmentedList>
					</View>
				)}
			</Each>
		</View>
	);
}
