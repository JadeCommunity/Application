import type { PreferencesState } from "../../../preferences/state";

import { Select } from "@jade/components/select";
import { availableLocales, t } from "nsh/i18n";

import { Setting } from "../../molecules/setting";

type LanguageSettingsProperties = {
	preferences: PreferencesState;
};

/** The page where a person picks the language. Each one has its own name, for who does not read the one that shows. */
export function LanguageSettings(properties: LanguageSettingsProperties) {
	const options = () => [
		{ value: "system", title: t("settings.language.system") },
		...availableLocales().map((locale) => ({ value: locale, title: t("settings.language.name", { locale }) })),
	];

	return (
		<Setting label={t("settings.language.label")}>
			<Select
				label={t("settings.language.label")}
				options={options()}
				value={properties.preferences.preferences().language}
				onChange={(language) => properties.preferences.change({ language })}
			/>
		</Setting>
	);
}
