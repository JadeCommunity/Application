import type { Session } from "../sessions/session";
import type { SessionSource } from "../sessions/source";
import type { PluginSource } from "./source";
import type { PluginSettings, RequestFailure } from "jade-client";

import { agentIdentifier, isAgentOff } from "../sessions/agents";
import { confirmTurnOff } from "../turn-off-question";
import { namePlugin } from "./names";

/** The plugin of a session that cannot go on, because it is off. */
export type PluginOff = {
	plugin: string;

	/** Its name. */
	name: string;

	/** Only the configuration file of the host turns it on. */
	isInFile: boolean;
};

/** Whether the person or the configuration file turned a plugin off. An older host has no switch, and every plugin on. */
export const isPluginOff = (plugin: PluginSettings) => plugin.switch?.enabled === false;

/** Why nobody can write in a session, when its plugin is off. */
export function findPluginOff(
	{ agents, plugins }: Pick<SessionSource, "agents" | "plugins">,
	session: Session,
): PluginOff | undefined {
	const identifier = session.agentIdentifier ?? agentIdentifier(session.agent);
	const agent = agents().find((candidate) => candidate.identifier === identifier);

	if (!agent || !isAgentOff(agent)) return undefined;

	const settings = plugins.all().find(({ plugin }) => plugin === agent.plugin);

	return {
		plugin: agent.plugin,
		name: namePlugin(agent.plugin, agents()),
		isInFile: settings?.switch?.source === "file",
	};
}

/** What came of the switch of a plugin. The person can keep one on that they were about to turn off. */
export type Switched = { kind: "done" } | { kind: "kept" } | { kind: "failed"; failure: RequestFailure };

/**
 * Turns a plugin on or off. The host refuses to turn one off whose sessions work or wait, and says how many. So the person
 * is asked with the numbers of that moment, and only when there is something to lose.
 */
export async function switchPlugin(
	source: Pick<PluginSource, "switchPlugin">,
	{ plugin, name }: Pick<PluginOff, "plugin" | "name">,
	enabled: boolean,
): Promise<Switched> {
	const outcome = await source.switchPlugin(plugin, enabled, false);

	if (outcome.kind === "done" || outcome.failure.reason !== "sessionsWorking") return outcome;

	if (!(await confirmTurnOff(name, outcome.failure.sessions))) return { kind: "kept" };

	return source.switchPlugin(plugin, enabled, true);
}
