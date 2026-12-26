import type { SettingsTools } from "../../../menu/application-menu";
import type { NotificationAccess } from "../../../notifications/system";
import type { PreferencesState } from "../../../preferences/state";
import type { SessionSource } from "../../../sessions/source";
import type { SettingsPage } from "../../../settings/pages";

import { cleanup, computed, effect, platform, untracked } from "nsh";
import { currentWindow, Window } from "nsh/desktop";
import { t } from "nsh/i18n";

import { appearancePage } from "../../../settings/appearance";
import { generalPage } from "../../../settings/general";
import { hostPages } from "../../../settings/host";
import { notificationsPage } from "../../../settings/notifications";
import { pathTo, settingsPageRegistry } from "../../../settings/pages";
import { pluginPages } from "../../../settings/plugins";
import { projectPages, PROJECTS_PAGE } from "../../../settings/projects";
import { createSettingsHistory } from "../../../settings/settings-history";
import { LastingDialog } from "../../atoms/lasting-dialog";
import { WINDOW_BUTTONS_OFFSET } from "../../molecules/panel-header/measures";
import { SettingsColumns } from "../settings-columns";
import { SettingsStack } from "../settings-stack";
import { settingsClasses } from "./classes";

type SettingsProperties = {
	/** Whether they are open. A window that is open already comes to the front each time this is set. */
	open: boolean;

	/** The identifier of the open page. A desktop opens the first one without it, and a phone the list. */
	page?: string;

	preferences: PreferencesState;

	/** Where the projects, the plugins and their agents come from. */
	sessions: SessionSource;

	/** Whether the person wrote something in a session that they did not send. */
	hasDraft: (session: string) => boolean;

	/** Whether the system lets notifications show. Without it, as on a phone, they have no page. */
	access?: NotificationAccess;

	onPageChange: (page?: string) => void;

	/** Calls `listener` with each page that they go to, whoever asks for it, until the function that it returns is called. */
	onPage: (listener: (page: string | undefined) => void) => () => void;

	/** Gives what the menu of the application does in the window of a desktop. */
	onTools?: (tools: SettingsTools) => void;

	onClose: () => void;
};

type FormProperties = Omit<SettingsProperties, "preferences" | "sessions" | "hasDraft" | "access"> & {
	pages: SettingsPage[];
};

/** How much of the width and of the height of the main window the settings take when they first open. */
const FIRST_SHARE = 0.8;

/** That share of the smallest main window. No word breaks in it, in English or in Portuguese. */
const MINIMUM_SIZE = { width: 576, height: 384 };

/**
 * The settings, with the same pages on every device: a window of their own on a desktop (D-0137), the sheet of the system
 * on iOS and a dialog that fills the window on Android (D-0128). Only this file knows the form.
 */
export function Settings(properties: SettingsProperties) {
	const ownPages = [
		generalPage(properties.preferences),
		appearancePage(properties.preferences),
		...(properties.access ? [notificationsPage(properties.preferences, properties.access)] : []),
	];

	const projects = projectPages({
		...properties.sessions,
		hasDraft: properties.hasDraft,
		open: properties.onPageChange,
		leave: (page) => {
			if (properties.page === page) properties.onPageChange(PROJECTS_PAGE);
		},
	});

	const plugins = pluginPages(properties.sessions);

	const host = hostPages(properties.sessions);
	const pages = computed(() => [
		...ownPages,
		...projects(),
		...plugins(),
		...host(),
		...settingsPageRegistry.entries(),
	]);

	const Form = platform.desktop ? SettingsWindow : SettingsDialog;

	return (
		<Form
			open={properties.open}
			pages={pages()}
			page={properties.page}
			onPageChange={properties.onPageChange}
			onPage={properties.onPage}
			onTools={properties.onTools}
			onClose={properties.onClose}
		/>
	);
}

/** The window of the settings. It is a scene of the main one, so that it closes with it and never stays alone. */
function SettingsWindow(properties: FormProperties) {
	const main = currentWindow();
	const history = createSettingsHistory(() => properties.pages, properties.onPageChange);

	cleanup(properties.onPage((page = properties.pages[0].identifier) => history.keep(page, properties.open)));

	const firstPlace = () => {
		const bounds = main.state()?.bounds;

		if (!bounds) return { size: MINIMUM_SIZE, position: "center" as const };

		const { origin, size } = bounds;
		const width = Math.round(FIRST_SHARE * size.width);
		const height = Math.round(FIRST_SHARE * size.height);

		return {
			size: { width, height },
			position: {
				x: Math.round(origin.x + (size.width - width) / 2),
				y: Math.round(origin.y + (size.height - height) / 2),
			},
		};
	};

	effect(() => {
		if (properties.open) untracked(() => Window.get("settings")?.focus());
	});

	return (
		<Window
			id="settings"
			title={t("settings.title")}
			titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}
			defaultSize={firstPlace().size}
			defaultPosition={firstPlace().position}
			minSize={MINIMUM_SIZE}
			restoreBounds
			open={properties.open}
			onOpenChange={({ open }) => {
				if (!open) properties.onClose();
			}}
		>
			<SettingsColumns
				pages={properties.pages}
				page={properties.page}
				history={history}
				onPageChange={properties.onPageChange}
				onTools={properties.onTools}
			/>
		</Window>
	);
}

/** The settings of a phone, over the application. */
function SettingsDialog(properties: FormProperties) {
	const classes = () => settingsClasses();

	// The dialog of Android takes the way back of the system before the pages in it do, so it leaves an open page first.
	const leavesPage = () => platform.os !== "ios" && properties.page !== undefined;

	return (
		<LastingDialog
			open={properties.open}
			animation="slide"
			presentation="pageSheet"
			grabber
			closeOnEscape={!leavesPage()}
			accessibilityLabel={t("settings.title")}
			class={classes().dialog()}
			onCancel={() => {
				if (leavesPage()) properties.onPageChange(pathTo(properties.pages, properties.page).at(-1)?.parent);
			}}
			onOpenChange={({ open }) => {
				if (!open) properties.onClose();
			}}
		>
			<SettingsStack
				pages={properties.pages}
				page={properties.page}
				onPageChange={properties.onPageChange}
				onPage={properties.onPage}
				onClose={properties.onClose}
			/>
		</LastingDialog>
	);
}
