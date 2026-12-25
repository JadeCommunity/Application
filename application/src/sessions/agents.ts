import type { AgentName } from "./session";
import type { Agent } from "jade-client";

import { t } from "nsh/i18n";

import { isOneOf } from "../host/known";

/** The agents of the default plugins, by the identifiers that their plugins give them. */
const AGENTS: ReadonlyMap<string, AgentName> = new Map([
	["claude-code", "claudeCode"],
	["pi", "pi"],
]);

/** The agents as the person knows them. A name is the same in every language. */
const NAMES: Readonly<Record<Exclude<AgentName, "unknown">, string>> = { claudeCode: "Claude Code", pi: "Pi" };

/** What keeps an agent from starting, as far as this version knows it. */
const NEEDS = ["missing", "signInRequired", "versionUnsupported"] as const;

/** Why an agent cannot start, in a few words. */
export function nameNeed({ state }: Agent): string {
	return t(`agent.states.${isOneOf(NEEDS, state) ? state : "unknown"}`);
}

export function nameAgent(agent: AgentName): string {
	return agent === "unknown" ? t("agent.unknown") : NAMES[agent];
}

/** The agent with that identifier in a host. */
export function findAgent(identifier: string | undefined): AgentName {
	return AGENTS.get(identifier ?? "") ?? "unknown";
}

/** The identifier of an agent in a host, unless the application does not know the agent. */
export function agentIdentifier(agent: AgentName): string | undefined {
	return [...AGENTS].find(([, name]) => name === agent)?.[0];
}
