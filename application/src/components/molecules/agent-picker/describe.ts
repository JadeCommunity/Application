import type { ComposerChoices } from "../../../sessions/choices";
import type { Agent } from "jade-client";

import { t } from "nsh/i18n";

import { nameNeed } from "../../../sessions/agents";
import { isReady } from "../../../sessions/starting";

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

/** What the row of the agents calls one of them, with what it needs before it can start, or the favorites. */
export function nameTab(agents: readonly Agent[], tab: string): string {
	const agent = agents.find(({ identifier }) => identifier === tab);

	if (!agent) return t("agentPicker.favorites");

	return isReady(agent) ? agent.name : `${agent.name} · ${nameNeed(agent)}`;
}
