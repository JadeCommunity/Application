import type { PreferencesState } from "../preferences/state";
import type { Setting, SettingsPage } from "./pages";

import { Select } from "@jade/components/select";
import { Switch } from "@jade/components/switch";
import { settingsIcon } from "@jade/icons";
import { effect, platform, signal } from "nsh";
import { Application, focusedWindow } from "nsh/desktop";
import { availableLocales, t } from "nsh/i18n";

/** The page with what is about the whole application: its language, and whether it opens at login on a desktop (D-0051). */
export function generalPage(preferences: PreferencesState): SettingsPage {
	return {
		identifier: "general",
		icon: settingsIcon,
		title: () => t("settings.general.title"),
		words: () => t("settings.general.words"),
		sections: [
			{ title: () => t("settings.general.interface"), settings: [languageSetting(preferences)] },
			...(platform.desktop ? [{ title: () => t("settings.general.start"), settings: [login] }] : []),
		],
	};
}

/** Each language has its own name, for who does not read the one that shows. */
function languageSetting({ preferences, change }: PreferencesState): Setting {
	const options = () => [
		{ value: "system", title: t("settings.general.language.system") },
		...availableLocales().map((locale) => ({ value: locale, title: t("settings.general.language.name", { locale }) })),
	];

	return {
		title: () => t("settings.general.language.label"),
		description: () => t("settings.general.language.description"),
		options: () => options().map((option) => option.title),
		choice: () => ({
			options,
			value: () => preferences().language,
			pick: (value) => change({ language: value }),
		}),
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
}

const login: Setting = {
	title: () => t("settings.general.login.label"),
	description: () => t("settings.general.login.description"),
	control: (properties) => {
		const isOn = signal(false);

		// The person can change it in the settings of the system, and come back.
		effect(() => {
			if (focusedWindow()) void Application.launchAtLogin().then((enabled) => isOn.set(enabled));
		});

		const turn = async (enabled: boolean) => {
			isOn.set(enabled);

			try {
				await Application.setLaunchAtLogin(enabled);
				isOn.set(await Application.launchAtLogin());
				properties.onProblem(isOn() === enabled ? undefined : t("settings.general.login.notApproved"));
			} catch {
				isOn.set(!enabled);
				properties.onProblem(t("settings.general.login.failed"));
			}
		};

		return (
			<Switch
				label={properties.label}
				describedBy={properties.describedBy}
				checked={isOn()}
				onChange={(checked) => void turn(checked)}
			/>
		);
	},
};
