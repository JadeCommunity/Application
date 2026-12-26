import { AlertDialog } from "nsh/base";
import { t } from "nsh/i18n";

import { formatCount } from "./sessions/format";

/** What goes with a project that the person removes from Jade. */
export type ProjectRemoval = {
	/** The name of the project. */
	project: string;

	/** How many sessions it has, and how many of them have a turn that ends with it. */
	sessions: number;
	unfinished: number;

	/** Whether the person wrote something in one of them and did not send it. */
	hasDrafts: boolean;
};

/** A sentence about so many sessions, which has a form of its own for one. */
function sentence(name: "sessions" | "unfinished", count: number): string[] {
	if (count === 0) return [];

	return [t(`settings.projects.remove.${name}.${count === 1 ? "one" : "several"}`, { count: formatCount(count) })];
}

/** Asks before a project goes with its sessions (D-0045). Nothing brings those back. */
export async function confirmRemoval({ project, sessions, unfinished, hasDrafts }: ProjectRemoval): Promise<boolean> {
	const { action } = await AlertDialog.show({
		title: t("settings.projects.remove.title", { project }),
		description: [
			...sentence("sessions", sessions),
			...sentence("unfinished", unfinished),
			...(hasDrafts ? [t("settings.projects.remove.drafts")] : []),
			t(`settings.projects.remove.${sessions === 0 ? "folderStays" : "historiesStay"}`),
		].join(" "),
		actions: [
			{ id: "keep", label: t("settings.projects.remove.keep"), role: "cancel" },
			{ id: "remove", label: t("settings.projects.remove.confirm"), role: "destructive" },
		],
	});

	return action === "remove";
}
