import type { Glyph } from "@jade/icons";

import { Icon } from "@jade/components/icon";
import { platform, Text, View } from "nsh";

import { besideLine } from "../../text-size";
import { settingNoteClasses } from "./classes";

type SettingNoteProperties = {
	icon: Glyph;
	text: string;

	/** Marks something that the person has to do something about. */
	attention?: boolean;
};

/** A line about the value of a setting, under its texts. */
export function SettingNote(properties: SettingNoteProperties) {
	const classes = () => settingNoteClasses({ attention: properties.attention === true, touch: !platform.desktop });

	return (
		<View class={classes().base()}>
			<View class={classes().iconPlace()} style={besideLine(18)}>
				<Icon glyph={properties.icon} size={12} class={classes().icon()} />
			</View>
			<Text class={classes().text()}>{properties.text}</Text>
		</View>
	);
}
