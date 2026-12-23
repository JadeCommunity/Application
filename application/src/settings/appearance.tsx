import type { AppearanceMode } from "../preferences/preferences";
import type { PreferencesState } from "../preferences/state";
import type { ThemeKind } from "../themes/theme";
import type { Setting, SettingsPage } from "./pages";

import { SegmentedControl } from "@jade/components/segmented-control";
import { Select } from "@jade/components/select";
import { monitorIcon, moonIcon, sunIcon, sunMoonIcon } from "@jade/icons";
import { t } from "nsh/i18n";

import { appearanceModes } from "../preferences/preferences";
import { findTheme, installedThemes } from "../themes/installed";

const MODE_ICONS = { system: monitorIcon, light: sunIcon, dark: moonIcon } satisfies Record<AppearanceMode, string>;

/** The page where a person picks the appearance and the theme of each kind (D-0108). */
export function appearancePage({ preferences, change }: PreferencesState): SettingsPage {
	const mode: Setting = {
		title: () => t("settings.appearance.mode.label"),
		description: () => t("settings.appearance.mode.description"),
		options: () => appearanceModes.map((value) => t(`settings.appearance.mode.${value}`)),
		control: (properties) => (
			<SegmentedControl
				label={properties.label}
				describedBy={properties.describedBy}
				segments={appearanceModes.map((value) => ({
					value,
					label: t(`settings.appearance.mode.${value}`),
					icon: MODE_ICONS[value],
				}))}
				value={preferences().mode}
				onChange={(value) => change({ mode: value })}
			/>
		),
	};

	const theme = (kind: ThemeKind): Setting => ({
		title: () => t(`settings.appearance.themes.${kind}.label`),
		description: () => t(`settings.appearance.themes.${kind}.description`),
		options: () => installedThemes(kind).map((installed) => installed.theme.name),
		control: (properties) => (
			<Select
				label={properties.label}
				describedBy={properties.describedBy}
				options={installedThemes(kind).map((installed) => ({
					value: installed.identifier,
					title: installed.theme.name,
				}))}
				value={findTheme(kind, preferences().themes[kind]).identifier}
				onChange={(identifier) => change({ themes: { ...preferences().themes, [kind]: identifier } })}
			/>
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
