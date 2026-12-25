import type { SessionSource } from "../sessions/source";

import { appInfo, cleanup, computed, effect, signal } from "nsh";
import { Tray } from "nsh/desktop";
import { t } from "nsh/i18n";

import waitingIcon from "../../assets/tray/jade-waiting.svg";
import icon from "../../assets/tray/jade.svg";
import { formatCount } from "../sessions/format";

/** The most sessions that the menu lists. The window has the others. */
const LISTED_SESSIONS = 8;

/** A line of more than 60 characters, with its first 59. The menu is as wide as its longest line. */
const LONG_LINE = /^(.{59}).{2}/su;

/** How long the icon waits for the first frame of the window, which macOS would draw 8 ms later after it. */
const START_MILLISECONDS = 300;

type WaitingSession = { identifier: string; line: string };

/** Shows the application in the tray, with the sessions that wait for the person. `open` shows the window, on a session or as it was. */
export function showTray({ all }: Pick<SessionSource, "all">, open: (session?: string) => void) {
	// The list changes with every age of a session, and an open menu should not.
	const waiting = computed<WaitingSession[]>(
		() =>
			all().flatMap(({ identifier, project, title, state }) =>
				state === "waiting" ? [{ identifier, line: cut(project === undefined ? title : `${project} · ${title}`) }] : [],
			),
		{ equals: isSame },
	);

	const isDue = signal(false);
	const timer = setTimeout(() => isDue.set(true), START_MILLISECONDS);
	cleanup(() => clearTimeout(timer));

	effect(() => {
		if (!isDue()) return;

		const name = appInfo().name ?? t("window.title");
		const count = waiting().length;
		const listed = waiting().slice(0, LISTED_SESSIONS);

		Tray.set({
			icon: count > 0 ? waitingIcon : icon,
			tooltip: count > 0 ? t("tray.waiting", { name, count: formatCount(count) }) : name,
			menu: [
				{ label: t("tray.open", { name }), onSelect: () => open() },
				{ type: "separator" },
				...(count > 0
					? [
							{ label: t("sessionList.groups.waiting"), disabled: true },
							...listed.map(({ identifier, line }) => ({ label: line, onSelect: () => open(identifier) })),
							count > LISTED_SESSIONS && {
								label: t("notifications.more", { count: formatCount(count - LISTED_SESSIONS) }),
								onSelect: () => open(),
							},
							{ type: "separator" as const },
						]
					: []),
				{ role: "quit" },
			],
		});
	});
}

function isSame(first: WaitingSession[], second: WaitingSession[]): boolean {
	return (
		first.length === second.length &&
		first.every(({ identifier, line }, index) => identifier === second[index].identifier && line === second[index].line)
	);
}

function cut(line: string): string {
	const start = LONG_LINE.exec(line)?.[1];

	return start === undefined ? line : `${start}…`;
}
