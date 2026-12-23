import type { PreferencesState } from "../preferences/state";
import type { ThemeKind } from "../themes/theme";
import type { Setting, SettingsPage } from "./pages";

import { Select } from "@jade/components/select";
import { sunMoonIcon } from "@jade/icons";
import { t } from "nsh/i18n";

import { SettingValue } from "../components/atoms/setting-value";
import { AppearanceModePicker } from "../components/molecules/appearance-mode-picker";
import { appearanceModes } from "../preferences/preferences";
import { findTheme, installedThemes } from "../themes/installed";

/** The page where a person picks the appearance and the theme of each kind (D-0108). */
export function appearancePage({ preferences, change }: PreferencesState): SettingsPage {
	const picked = (kind: ThemeKind) => findTheme(kind, preferences().themes[kind]);

	const mode: Setting = {
		wide: true,
		title: () => t("settings.appearance.mode.label"),
		description: () => t("settings.appearance.mode.description"),
		options: () => appearanceModes.map((value) => t(`settings.appearance.mode.${value}`)),
		control: (properties) => (
			<AppearanceModePicker
				label={properties.label}
				describedBy={properties.describedBy}
				value={preferences().mode}
				themes={{ dark: picked("dark").theme, light: picked("light").theme }}
				onChange={(value) => change({ mode: value })}
			/>
		),
	};

	const theme = (kind: ThemeKind): Setting => ({
		title: () => t(`settings.appearance.themes.${kind}.label`),
		description: () => t(`settings.appearance.themes.${kind}.description`),
		options: () => installedThemes(kind).map((installed) => installed.theme.name),
		control: (properties) => (
			<If when={installedThemes(kind).length > 1} else={<SettingValue text={picked(kind).theme.name} />}>
				<Select
					label={properties.label}
					describedBy={properties.describedBy}
					options={installedThemes(kind).map((installed) => ({
						value: installed.identifier,
						title: installed.theme.name,
					}))}
					value={picked(kind).identifier}
					onChange={(identifier) => change({ themes: { ...preferences().themes, [kind]: identifier } })}
				/>
			</If>
		),
	});

	return {
		identifier: "appearance",
		icon: sunMoonIcon,
		title: () => t("settings.appearance.title"),
		words: () => t("settings.appearance.words"),
		sections: [{ title: () => t("settings.appearance.colors"), settings: [mode, theme("light"), theme("dark")] }],
	};
}
