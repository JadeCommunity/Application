import type { Agent, Setting } from "jade-client";

import { t } from "nsh/i18n";

import { findAgent, nameAgent } from "../sessions/agents";

/** The settings that every plugin with one agent has. Their texts are of Jade, and not of a plugin. */
const STANDARD_SETTINGS = { program: "text", arguments: "arguments", environment: "variables" } as const;

/** The plugins of Jade without an agent. A name is the same in every language. */
const NAMES: ReadonlyMap<string, string> = new Map([["git", "Git"]]);

/** The agents of a plugin, in the order of the host. */
export function agentsOf(plugin: string, agents: readonly Agent[]): Agent[] {
	return agents.filter((agent) => agent.plugin === plugin);
}

/** The name of a plugin. A host gives only its identifier, so a plugin with one agent has the name of that. */
export function namePlugin(plugin: string, agents: readonly Agent[] = []): string {
	const [agent, ...others] = agentsOf(plugin, agents);

	if (agent && others.length === 0) return agent.name;

	const known = findAgent(plugin);

	return known === "unknown" ? (NAMES.get(plugin) ?? plugin) : nameAgent(known);
}

function standardKey({ key, control }: Setting): keyof typeof STANDARD_SETTINGS | undefined {
	return Object.entries(STANDARD_SETTINGS).some(([name, type]) => name === key && type === control.type)
		? (key as keyof typeof STANDARD_SETTINGS)
		: undefined;
}

/** Whether a setting is the program of an agent, which cannot be empty. */
export function isProgram(setting: Setting): boolean {
	return standardKey(setting) === "program";
}

/** The title of a setting. That of a plugin is in the words of the plugin. */
export function nameSetting(setting: Setting): string {
	const key = standardKey(setting);

	return key ? t(`settings.plugins.standard.${key}.label`) : setting.title;
}

export function describeSetting(setting: Setting): string {
	const key = standardKey(setting);

	return key ? t(`settings.plugins.standard.${key}.description`) : (setting.description ?? "");
}
