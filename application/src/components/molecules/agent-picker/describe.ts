import type { ComposerChoices } from "../../../sessions/choices";

import { t } from "nsh/i18n";

/**
 * What a session runs with, as the button that opens the choices says it to screen readers and in its tooltip: the model, its
 * effort and the permission mode, and that the agent never asks in this one.
 * What the person picked stands there while it is on its way, and says so.
 */
export function describeChoices({ model, mode }: Pick<ComposerChoices, "model" | "mode">): string {
	const picking = model?.picking;

	const names = [
		model && ((picking ?? model).model?.name ?? t("modelPicker.none")),
		(picking ?? model)?.effort?.name,
		picking && t("agentPicker.changing"),
		mode && (mode.mode?.name ?? t("modePicker.none")),
		mode?.mode?.unrestricted ? t("modePicker.unrestricted") : undefined,
	];

	return t("agentPicker.label", { names: names.filter(Boolean).join(", ") });
}
