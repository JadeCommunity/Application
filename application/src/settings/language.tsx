import type { PreferencesState } from "../preferences/state";
import type { Setting, SettingsPage } from "./pages";

import { Select } from "@jade/components/select";
import { languagesIcon } from "@jade/icons";
import { availableLocales, t } from "nsh/i18n";

/** The page where a person picks the language. Each one has its own name, for who does not read the one that shows. */
export function languagePage({ preferences, change }: PreferencesState): SettingsPage {
	const options = () => [
		{ value: "system", title: t("settings.language.system") },
		...availableLocales().map((locale) => ({ value: locale, title: t("settings.language.name", { locale }) })),
	];

	const language: Setting = {
		title: () => t("settings.language.label"),
		description: () => t("settings.language.description"),
		options: () => options().map((option) => option.title),
		control: (properties) => (
			<Select
				label={properties.label}
				describedBy={properties.describedBy}
				options={options()}
				value={preferences().language}
				onChange={(value) => change({ language: value })}
			/>
		),
	};

	return {
		identifier: "language",
		icon: languagesIcon,
		title: () => t("settings.language.title"),
		words: () => t("settings.language.words"),
		sections: [{ title: () => t("settings.language.interface"), settings: [language] }],
	};
}
