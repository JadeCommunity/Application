import { AlertDialog } from "nsh/base";
import { t } from "nsh/i18n";

/**
 * Asks before the person throws away what they wrote: into the text of a link, or as a change of a prompt that waits in the
 * queue.
 */
export async function confirmDiscard(what: "link" | "change"): Promise<boolean> {
	const { action } = await AlertDialog.show({
		title: t(`discard.${what}.title`),
		description: t(`discard.${what}.text`),
		// On macOS Escape keeps the text, and Return presses nothing, because NSH gives it to no destructive action.
		actions: [
			{ id: "keep", label: t("discard.keep"), role: "cancel" },
			{ id: "discard", label: t("discard.confirm"), role: "destructive" },
		],
	});

	return action === "discard";
}
