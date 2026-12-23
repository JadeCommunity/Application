import type { PreferencesState } from "../../../preferences/state";
import type { SettingsPage } from "../../../settings/pages";

import { languagesIcon, sunMoonIcon } from "@jade/icons";
import { platform } from "nsh";
import { Dialog } from "nsh/base";
import { t } from "nsh/i18n";

import { settingsPageRegistry } from "../../../settings/pages";
import { AppearanceSettings } from "../appearance-settings";
import { LanguageSettings } from "../language-settings";
import { SettingsColumns } from "../settings-columns";
import { SettingsStack } from "../settings-stack";
import { settingsClasses } from "./classes";

type SettingsProperties = {
	open: boolean;

	/** The identifier of the open page. A desktop opens the first one without it, and a phone the list. */
	page?: string;

	preferences: PreferencesState;
	onPageChange: (page?: string) => void;
	onClose: () => void;
};

/**
 * How the settings stand over the application (D-0128): a modal on a desktop and the sheet of the system on iOS. NSH has no
 * sheet of the system for Android, so there the dialog fills the window. Only this file knows the form.
 */
type Form = "modal" | "sheet" | "screen";

const FORM = platform.select<Form>({ desktop: "modal", ios: "sheet" }) ?? "screen";

const Pages = FORM === "modal" ? SettingsColumns : SettingsStack;

/** The settings, with the same pages on every device. */
export function Settings(properties: SettingsProperties) {
	const ownPages: SettingsPage[] = [
		{
			identifier: "appearance",
			icon: sunMoonIcon,
			title: () => t("settings.appearance.title"),
			content: () => <AppearanceSettings preferences={properties.preferences} />,
		},
		{
			identifier: "language",
			icon: languagesIcon,
			title: () => t("settings.language.title"),
			content: () => <LanguageSettings preferences={properties.preferences} />,
		},
	];
	const pages = () => [...ownPages, ...settingsPageRegistry.entries()];

	// The dialog of Android takes the way back of the system before the pages in it do, so it leaves an open page first.
	const leavesPage = () => FORM === "screen" && properties.page !== undefined;
	const classes = settingsClasses({ form: FORM });

	return (
		<Dialog
			open={properties.open}
			animation={FORM === "modal" ? "fade" : "slide"}
			presentation="pageSheet"
			grabber
			closeOnEscape={!leavesPage()}
			accessibilityLabel={t("settings.title")}
			backdropClass={FORM === "modal" ? classes.backdrop() : undefined}
			backdropTestID="settingsBackdrop"
			class={classes.base()}
			onCancel={() => {
				if (leavesPage()) properties.onPageChange();
			}}
			onOpenChange={({ open }) => {
				if (!open) properties.onClose();
			}}
		>
			<Pages
				pages={pages()}
				page={properties.page}
				onPageChange={properties.onPageChange}
				onClose={properties.onClose}
			/>
		</Dialog>
	);
}
