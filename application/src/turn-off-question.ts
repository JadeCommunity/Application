import type { HostSessions } from "jade-client";

import { AlertDialog } from "nsh/base";
import { t } from "nsh/i18n";

import { formatCount } from "./sessions/format";

/** A sentence about so many sessions, which has a form of its own for one. */
function sentence(name: "working" | "waiting" | "starting", count: number): string[] {
	if (count === 0) return [];

	return [t(`pluginSwitch.question.${name}.${count === 1 ? "one" : "several"}`, { count: formatCount(count) })];
}

/** Asks before a plugin goes off, because that ends the turns of its sessions. */
export async function confirmTurnOff(
	plugin: string,
	{ working, waitingForPerson, starting }: HostSessions,
): Promise<boolean> {
	const { action } = await AlertDialog.show({
		title: t("pluginSwitch.question.title", { plugin }),
		description: [
			...sentence("working", working),
			...sentence("waiting", waitingForPerson),
			...sentence("starting", starting),
			t("pluginSwitch.question.stays"),
		].join(" "),
		actions: [
			{ id: "keep", label: t("pluginSwitch.question.keep"), role: "cancel" },
			{ id: "turnOff", label: t("pluginSwitch.question.confirm"), role: "destructive" },
		],
	});

	return action === "turnOff";
}
