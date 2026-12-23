import { AlertDialog } from "nsh/base";
import { t } from "nsh/i18n";

/** Asks whether the text of a link replaces the one of the new session. It does not say what the link brings. */
export async function confirmReplacement(): Promise<boolean> {
	const { action } = await AlertDialog.show({
		title: t("links.replace.title"),
		description: t("links.replace.text"),
		actions: [
			{ id: "keep", label: t("links.replace.keep"), role: "cancel" },
			{ id: "replace", label: t("links.replace.replace"), role: "destructive" },
		],
	});

	return action === "replace";
}
