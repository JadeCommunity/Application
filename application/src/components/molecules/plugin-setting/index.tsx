import type { ControlProperties, ControlType } from "./properties";

import { platform, Text } from "nsh";
import { t } from "nsh/i18n";

import { isOneOf } from "../../../host/known";
import { pluginSettingClasses } from "./classes";
import { ReadOnlyValue } from "./read-only";
import { ArgumentsControl, VariablesControl } from "./several";
import { BooleanControl, NumberControl, TextControl } from "./single";

/** The types that have a control here. */
const KNOWN_TYPES = ["text", "number", "integer", "boolean", "arguments", "variables"] as const;

/** Whether a type has a control here. A newer host can have others. */
export function hasControl(type: ControlType): boolean {
	return isOneOf(KNOWN_TYPES, type);
}

/** Whether the control of a type has more to show than the end of a row has room for. */
export function isWideControl(type: ControlType): boolean {
	return type === "arguments" || type === "variables";
}

/**
 * The control of a setting of a plugin, which the host gives as data (D-0085). Its type, and whether the configuration file
 * sets it, stay as they were when it was made.
 */
export function PluginSetting(properties: ControlProperties) {
	const { control, source } = properties.setting;

	if (source === "file" && hasControl(control.type)) return <ReadOnlyValue setting={properties.setting} />;

	switch (control.type) {
		case "text":
			return <TextControl {...(properties as ControlProperties<"text">)} />;
		case "number":
		case "integer":
			return <NumberControl {...(properties as ControlProperties<"number" | "integer">)} />;
		case "boolean":
			return <BooleanControl {...(properties as ControlProperties<"boolean">)} />;
		case "arguments":
			return <ArgumentsControl {...(properties as ControlProperties<"arguments">)} />;
		case "variables":
			return <VariablesControl {...(properties as ControlProperties<"variables">)} />;
		default:
			return <UnknownControl />;
	}
}

/** Stands for the control of a type that a newer host has. */
function UnknownControl() {
	const classes = () => pluginSettingClasses({ touch: !platform.desktop });

	return <Text class={classes().note()}>{t("settings.plugins.unknown")}</Text>;
}
