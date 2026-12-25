import { AlertDialog } from "nsh/base";
import { t } from "nsh/i18n";

/** Asks before the person throws away what they wrote into the text of a link. */
export async function confirmDiscard(): Promise<boolean> {
	const { action } = await AlertDialog.show({
		title: t("links.discard.title"),
		description: t("links.discard.text"),
		// On macOS Escape keeps the text, and Return presses nothing, because NSH gives it to no destructive action.
		actions: [
			{ id: "keep", label: t("links.keep"), role: "cancel" },
			{ id: "discard", label: t("links.discard.confirm"), role: "destructive" },
		],
	});

	return action === "discard";
}
