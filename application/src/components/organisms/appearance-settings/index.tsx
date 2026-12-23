import type { AppearanceMode } from "../../../preferences/preferences";
import type { PreferencesState } from "../../../preferences/state";
import type { ThemeKind } from "../../../themes/theme";

import { SegmentedControl } from "@jade/components/segmented-control";
import { Select } from "@jade/components/select";
import { monitorIcon, moonIcon, sunIcon } from "@jade/icons";
import { t } from "nsh/i18n";

import { appearanceModes } from "../../../preferences/preferences";
import { findTheme, installedThemes } from "../../../themes/installed";
import { Setting } from "../../molecules/setting";

type AppearanceSettingsProperties = {
	preferences: PreferencesState;
};

const MODE_ICONS = { system: monitorIcon, light: sunIcon, dark: moonIcon } satisfies Record<AppearanceMode, string>;

const KINDS: ThemeKind[] = ["light", "dark"];

/** The page where a person picks the appearance and the theme of each kind (D-0108). */
export function AppearanceSettings(properties: AppearanceSettingsProperties) {
	const preferences = () => properties.preferences.preferences();

	return (
		<>
			<Setting label={t("settings.appearance.mode.label")}>
				<SegmentedControl
					label={t("settings.appearance.mode.label")}
					segments={appearanceModes.map((mode) => ({
						value: mode,
						label: t(`settings.appearance.mode.${mode}`),
						icon: MODE_ICONS[mode],
					}))}
					value={preferences().mode}
					onChange={(mode) => properties.preferences.change({ mode })}
				/>
			</Setting>
			<Each of={KINDS}>
				{(kind) => (
					<Setting label={t(`settings.appearance.themes.${kind()}`)}>
						<Select
							label={t(`settings.appearance.themes.${kind()}`)}
							options={installedThemes(kind()).map(({ identifier, theme }) => ({
								value: identifier,
								title: theme.name,
							}))}
							value={findTheme(kind(), preferences().themes[kind()]).identifier}
							onChange={(identifier) =>
								properties.preferences.change({ themes: { ...preferences().themes, [kind()]: identifier } })
							}
						/>
					</Setting>
				)}
			</Each>
		</>
	);
}
