import type { HistorySteps } from "./history";

import { arrowLeftIcon, arrowRightIcon } from "@jade/icons";
import { t } from "nsh/i18n";

import { registerCommands } from "../commands/registry";

/** The keys of macOS and of its browsers, in every window with a history. */
export const HISTORY_SHORTCUTS = { back: "mod+[", forward: "mod+]" } as const;

/** Registers the commands that go back and forward in the main window. */
export function registerHistoryCommands(steps: HistorySteps) {
	const directions = [
		["back", arrowLeftIcon],
		["forward", arrowRightIcon],
	] as const;

	registerCommands(
		directions.map(([direction, icon]) => ({
			identifier: `history.${direction}`,
			icon,
			label: () => t(`history.${direction}`),
			words: () => t("history.words"),
			shortcut: HISTORY_SHORTCUTS[direction],
			available: () => steps.title(direction) !== undefined,
			run: () => steps.take(direction),
		})),
	);
}
