import type { ControlKind, ControlProperties } from "./properties";

import { platform, Text } from "nsh";
import { t } from "nsh/i18n";

import { pluginSettingClasses } from "./classes";
import { ReadOnlyValue } from "./read-only";
import { ArgumentsControl, VariablesControl } from "./several";
import { BooleanControl, NumberControl, TextControl } from "./single";

/** Whether the control of a kind has more to show than the end of a row has room for. */
export function isWideControl(kind: ControlKind): boolean {
	return kind === "arguments" || kind === "variables";
}

/**
 * The control of a setting of a plugin, which the host gives as data (D-0085). Its kind, and whether the configuration file
 * sets it, stay as they were when it was made.
 */
export function PluginSetting(properties: ControlProperties) {
	const { control, source } = properties.setting;

	if (control.kind === "unknown") return <UnknownControl />;

	if (source === "file") return <ReadOnlyValue setting={properties.setting} />;

	switch (control.kind) {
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
	}
}

/** Stands for the control of a kind that a newer host has. */
function UnknownControl() {
	const classes = () => pluginSettingClasses({ touch: !platform.desktop });

	return <Text class={classes().note()}>{t("settings.plugins.unknown")}</Text>;
}
