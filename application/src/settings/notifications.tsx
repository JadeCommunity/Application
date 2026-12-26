import type { NotificationAccess } from "../notifications/system";
import type { NotificationPreferences } from "../preferences/preferences";
import type { PreferencesState } from "../preferences/state";
import type { Setting, SettingsPage } from "./pages";

import { Button } from "@jade/components/button";
import { Switch } from "@jade/components/switch";
import { bellIcon } from "@jade/icons";
import { appInfo, effect, signal } from "nsh";
import { Application, focusedWindow } from "nsh/desktop";
import { t } from "nsh/i18n";

import { notifiedEvents } from "../notifications/events";
import { openSystemSettings } from "../notifications/system";

/** The page where a person picks what Jade tells them while they are elsewhere, and whether it opens at login (D-0051). */
export function notificationsPage(
	{ preferences, change }: PreferencesState,
	{ permission, refresh, request }: NotificationAccess,
): SettingsPage {
	const toggle = (name: keyof NotificationPreferences): Setting => ({
		title: () => t(`settings.notifications.${name}.label`),
		description: () => t(`settings.notifications.${name}.description`),
		control: (properties) => (
			<Switch
				label={properties.label}
				describedBy={properties.describedBy}
				checked={preferences().notifications[name]}
				onChange={(checked) => change({ notifications: { ...preferences().notifications, [name]: checked } })}
			/>
		),
	});

	/** Why nothing would show, with the way to change it. */
	const refused: Setting = {
		title: () => t("settings.notifications.refused.label"),
		description: () => t("settings.notifications.refused.description"),
		control: () => (
			<Button
				label={t("settings.notifications.refused.open")}
				onPress={() => void openSystemSettings(appInfo().id ?? "")}
			/>
		),
	};

	const notAsked: Setting = {
		title: () => t("settings.notifications.notAsked.label"),
		description: () => t("settings.notifications.notAsked.description"),
		control: () => <Button label={t("settings.notifications.notAsked.allow")} onPress={() => void request()} />,
	};

	const unavailable: Setting = {
		title: () => t("settings.notifications.unavailable.label"),
		description: () => t("settings.notifications.unavailable.description"),
	};

	const problems = { denied: refused, default: notAsked, unavailable };

	const problem = () => {
		const current = permission();

		return current === undefined || current === "granted" ? [] : [problems[current]];
	};

	const events = notifiedEvents.map(toggle);
	const sound = [toggle("sound")];

	const login: Setting = {
		title: () => t("settings.notifications.login.label"),
		description: () => t("settings.notifications.login.description"),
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
					properties.onProblem(isOn() === enabled ? undefined : t("settings.notifications.login.notApproved"));
				} catch {
					isOn.set(!enabled);
					properties.onProblem(t("settings.notifications.login.failed"));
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

	effect(() => {
		if (focusedWindow()) void refresh();
	});

	return {
		identifier: "notifications",
		icon: bellIcon,
		title: () => t("settings.notifications.title"),
		words: () => t("settings.notifications.words"),
		sections: [
			{
				title: () => t("settings.notifications.events"),
				description: () => t("settings.notifications.silence"),
				get settings() {
					return [...problem(), ...events];
				},
			},
			{ title: () => t("settings.notifications.sounds"), settings: sound },
			{ title: () => t("settings.notifications.start"), settings: [login] },
		],
	};
}
