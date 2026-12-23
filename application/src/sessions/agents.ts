import type { AgentName } from "./session";

import { t } from "nsh/i18n";

/** The agents as the person knows them. A name is the same in every language. */
const NAMES: Readonly<Record<Exclude<AgentName, "unknown">, string>> = { claudeCode: "Claude Code", pi: "Pi" };

export function nameAgent(agent: AgentName): string {
	return agent === "unknown" ? t("agent.unknown") : NAMES[agent];
}
