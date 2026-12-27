import type { SessionDeletion } from "jade-client";

import { AlertDialog } from "nsh/base";
import { t } from "nsh/i18n";

import { formatCount } from "./sessions/format";

/** What a person has to know before a session goes. */
export type DeletionQuestion = {
	title: string;
	deletion: SessionDeletion;

	/** Whether messages wait in its queue. */
	hasQueue: boolean;

	/** Whether the person wrote something in it, or in one under it, and did not send it. */
	hasDrafts: boolean;
};

/** What the sessions under it lose. */
function startedSentences({ started, startedWorking }: SessionDeletion): string[] {
	if (started === 0) return [];

	if (started === 1) return [t(startedWorking === 0 ? "deletion.started.one" : "deletion.started.oneWorking")];

	const working = { count: formatCount(startedWorking) };

	return [
		t("deletion.started.several", { count: formatCount(started) }),
		...(startedWorking === 0 ? [] : [t(`deletion.working.${startedWorking === 1 ? "one" : "several"}`, working)]),
	];
}

/** Asks before a session goes for good. Nothing brings it back, so the question says all that goes, and what stays. */
export async function confirmDeletion({ title, deletion, hasQueue, hasDrafts }: DeletionQuestion): Promise<boolean> {
	const goes = [
		t(hasQueue ? "deletion.conversationAndQueue" : "deletion.conversation"),
		...(deletion.works ? [t("deletion.works")] : []),
		...startedSentences(deletion),
		...(hasDrafts ? [t("deletion.drafts")] : []),
	];

	const { action } = await AlertDialog.show({
		title: t("deletion.title", { title }),
		description: `${goes.join(" ")}\n\n${t("deletion.stays")}`,
		// On macOS Escape keeps the session, and Return presses nothing, because NSH gives it to no destructive action.
		actions: [
			{ id: "keep", label: t("deletion.keep"), role: "cancel" },
			{ id: "delete", label: t("deletion.confirm"), role: "destructive" },
		],
	});

	return action === "delete";
}
