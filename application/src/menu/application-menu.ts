import type { CommandCenterState } from "../commands/center";
import type { Direction, HistorySteps } from "../navigation/history";
import type { Accessor } from "nsh";
import type { MenuItem } from "nsh/desktop";

import { computed, effect, openUrl, platform } from "nsh";
import { t } from "nsh/i18n";

import { canRun, COMMAND_CENTER_SHORTCUT, findCommand } from "../commands/registry";
import { HISTORY_SHORTCUTS } from "../navigation/history-commands";

type MenuEntry = Exclude<MenuItem, { type: "separator" }>;

const REPOSITORY = "https://github.com/JadeCommunity/Application";

/** The window that the person is in. There is none while the main one is closed, although the application goes on. */
export type WindowInFront = "main" | "settings" | undefined;

/** What the window of the settings does for the entries that every window answers in its own way. */
export type SettingsTools = {
	history: HistorySteps;
	focusSearch: () => void;
};

type ApplicationMenuOptions = {
	/** Gives the menu to the system. */
	show: (items: MenuItem[]) => void;

	inFront: Accessor<WindowInFront>;

	/** Brings the main window back. */
	showWindow: () => void;

	/** Closes the window in front, as its button does. */
	closeWindow: () => void;

	commandCenter: CommandCenterState;

	/** Those of the settings, once their window opened. */
	settings: () => SettingsTools | undefined;
};

/** Where an entry works. The keys of the main window do nothing while the settings are in front, and so do its entries. */
const IN_MAIN: readonly WindowInFront[] = ["main"];

/** An entry of these brings the main window back. */
const WITHOUT_WINDOW: readonly WindowInFront[] = ["main", undefined];
const ANYWHERE: readonly WindowInFront[] = ["main", "settings", undefined];

/**
 * Shows the menu of the application at the top of the screen of a Mac, and keeps it at what the person can do now. An
 * entry of a command takes its name, its keys and its state from the registry. NSH adds the menu Services, and macOS the
 * search to Help and the open windows to Window.
 */
export function showApplicationMenu(options: ApplicationMenuOptions) {
	const { show, inFront, showWindow, closeWindow, commandCenter, settings } = options;

	if (platform.os !== "macos") return;

	const isIn = (places: readonly WindowInFront[]) => places.includes(inFront());

	const act = (action: () => void) => () => {
		if (inFront() === undefined) showWindow();

		action();
	};

	const command = (identifier: string, places = IN_MAIN): MenuEntry | undefined => {
		const found = findCommand(identifier);

		return (
			found && {
				label: (found.menuLabel ?? found.label)(),
				shortcut: found.shortcut,
				disabled: !isIn(places) || !canRun(found),
				onSelect: act(() => commandCenter.run(found)),
			}
		);
	};

	const settingsTools = () => (inFront() === "settings" ? settings() : undefined);

	const step = (direction: Direction): MenuEntry | undefined => {
		const history = settingsTools()?.history;

		if (!history) return command(`history.${direction}`);

		return {
			label: t(`history.${direction}`),
			shortcut: HISTORY_SHORTCUTS[direction],
			disabled: history.title(direction) === undefined,
			onSelect: () => history.take(direction),
		};
	};

	const search = (): MenuEntry | undefined => {
		const tools = settingsTools();

		if (!tools) return command("sessions.search");

		return {
			label: t("menu.searchSettings"),
			shortcut: findCommand("sessions.search")?.shortcut,
			onSelect: tools.focusSearch,
		};
	};

	/** Both have Command+W, as in Safari: it closes the tab while there is one, and then the window. */
	const closings = (): (MenuEntry | undefined)[] => {
		const tab = command("viewPanel.closeTab");
		const closesTab = tab?.disabled === false;

		return [
			tab && { ...tab, shortcut: closesTab ? "mod+w" : undefined },
			{
				// The role of NSH would make this the menu Window, where macOS lists the open ones.
				label: t("menu.closeWindow"),
				shortcut: closesTab ? "mod+shift+w" : "mod+w",
				disabled: inFront() === undefined,
				onSelect: closeWindow,
			},
		];
	};

	const separator = { type: "separator" } as const;

	const items = (): MenuItem[] => [
		{
			// macOS writes the name of the application here.
			label: t("window.title"),
			submenu: [
				{ role: "about" },
				separator,
				command("settings.open", ANYWHERE),
				separator,
				{ role: "hide" },
				{ role: "hideOthers" },
				{ role: "showAll" },
				separator,
				{ role: "quit" },
			],
		},
		{
			label: t("menu.file"),
			submenu: [
				command("session.new", WITHOUT_WINDOW),
				command("project.add", WITHOUT_WINDOW),
				separator,
				...closings(),
			],
		},
		{
			label: t("menu.edit"),
			submenu: [
				{ role: "undo" },
				{ role: "redo" },
				separator,
				{ role: "cut" },
				{ role: "copy" },
				{ role: "paste" },
				{ role: "selectAll" },
				separator,
				search(),
			],
		},
		{
			label: t("menu.view"),
			submenu: [
				command("sidebar.toggle"),
				command("viewPanel.toggle"),
				separator,
				{
					label: t("menu.commandCenter"),
					shortcut: COMMAND_CENTER_SHORTCUT,
					disabled: !isIn(WITHOUT_WINDOW),
					onSelect: act(commandCenter.open),
				},
				separator,
				step("back"),
				step("forward"),
				separator,
				{ role: "toggleFullScreen" },
			],
		},
		{
			label: t("menu.session"),
			submenu: [
				command("session.settle"),
				command("session.stop"),
				separator,
				command("queue.continue"),
				command("queue.sendNext"),
				command("queue.changeLast"),
				separator,
				command("session.delete"),
			],
		},
		{
			label: t("menu.window"),
			submenu: [
				{ role: "minimize" },
				{ role: "zoom" },
				separator,

				// macOS lists the open windows after this, and a closed one is none of them.
				inFront() === undefined && { label: t("menu.mainWindow"), onSelect: showWindow },
			],
		},
		{
			label: t("menu.help"),
			submenu: [{ label: t("menu.repository"), onSelect: () => void openUrl(REPOSITORY) }],
		},
	];

	// Each change takes an open menu away from the person, so only one that they would see counts. JSON leaves out the
	// functions, which read what they need as they run.
	const shown = computed(items, {
		equals: (previous, next) => JSON.stringify(previous) === JSON.stringify(next),
	});

	effect(() => show(shown()));
}
