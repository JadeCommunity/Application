import type { ControlProperties } from "./properties";
import type { Variable } from "./rows";

import { platform, signal, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { formatNumber } from "../../../sessions/format";
import { SettingValue } from "../../atoms/setting-value";
import { pluginSettingClasses } from "./classes";
import { Reveal } from "./several";

/** Stands for a hidden value, whose length it does not tell. */
const HIDDEN = "••••••••";

/** The value of a setting that the configuration file sets, which nobody can change here. */
export function ReadOnlyValue(properties: Pick<ControlProperties, "setting">) {
	const classes = () => pluginSettingClasses({ touch: !platform.desktop });
	const control = () => properties.setting.control;

	const single = () => {
		const current = control();

		switch (current.type) {
			case "text":
				return current.choices.find((choice) => choice.value === current.value)?.label ?? current.value;
			case "number":
			case "integer":
				return formatNumber(current.value);
			case "boolean":
				return t(current.value ? "settings.plugins.on" : "settings.plugins.off");
			default:
				return undefined;
		}
	};

	const values = () => {
		const current = control();

		return current.type === "arguments" ? current.value : undefined;
	};

	const variables = () => {
		const current = control();

		return current.type === "variables"
			? Object.entries(current.value).map(([name, value]) => ({ name, value }))
			: undefined;
	};

	const isEmpty = () => single() === "" || values()?.length === 0 || variables()?.length === 0;

	return (
		<>
			<If when={isEmpty()}>
				<Text class={classes().note()}>{t("settings.plugins.empty")}</Text>
			</If>
			<If when={single()}>{(text) => <SettingValue text={text()} />}</If>
			<If when={values()?.length}>
				<View class={classes().values()}>
					<Each of={values()} key="index">
						{(value) => <Text class={classes().value()}>{value()}</Text>}
					</Each>
				</View>
			</If>
			<If when={variables()?.length}>
				<View>
					<Each of={variables()} key={(variable) => variable.name}>
						{(variable) => <ReadOnlyVariable variable={variable()} />}
					</Each>
				</View>
			</If>
		</>
	);
}

type ReadOnlyVariableProperties = {
	variable: Variable;
};

function ReadOnlyVariable(properties: ReadOnlyVariableProperties) {
	const classes = () => pluginSettingClasses({ touch: !platform.desktop });
	const revealed = signal(false);

	return (
		<View class={classes().readOnlyVariable()}>
			<Text class={classes().variableName()}>{properties.variable.name}</Text>
			<Text
				accessibilityLabel={revealed() ? undefined : t("settings.plugins.variables.hidden")}
				class={classes().value()}
			>
				{revealed() ? properties.variable.value : HIDDEN}
			</Text>
			<Reveal name={properties.variable.name} revealed={revealed()} onChange={(shown) => revealed.set(shown)} />
		</View>
	);
}
