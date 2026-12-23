import { AlertDialog } from "nsh/base";
import { t } from "nsh/i18n";

/** What takes the text of a new session away: the text of another link, or the person who discards it. */
export type Loss = "replace" | "discard";

/** Asks before the person loses the text of a new session. It does not say what a link brings. */
export async function confirmLoss(loss: Loss): Promise<boolean> {
	const { action } = await AlertDialog.show({
		title: t(`links.${loss}.title`),
		description: t(`links.${loss}.text`),
		// The question can come while the person types. On macOS Escape keeps the text, and Return presses nothing, because
		// NSH gives it to no destructive action.
		actions: [
			{ id: "keep", label: t("links.keep"), role: "cancel" },
			{ id: "lose", label: t(`links.${loss}.confirm`), role: "destructive" },
		],
	});

	return action === "lose";
}
