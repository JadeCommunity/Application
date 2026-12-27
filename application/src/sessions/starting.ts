import type { Session, UnstartedSession } from "./session";
import type { SessionSource } from "./source";
import type { Agent, AgentModel, SessionCreateParameters } from "jade-client";
import type { Accessor } from "nsh";

import { t } from "nsh/i18n";

import { agentIdentifier, findAgent, isAgentOff } from "./agents";

/** What a new session starts with so far. It has no agent while the host has none that can start. */
export type NewSessionSettings = Partial<SessionCreateParameters>;

/** An agent that a session ran, with the model and its effort. */
export type UsedModel = Pick<SessionCreateParameters, "agent" | "model">;

/** Where the model that was used last is kept (D-0101). */
export type ModelMemory = {
	last: Accessor<UsedModel | undefined>;
	keep: (used: UsedModel) => void;
};

/** How new sessions start: in which project, and with what until the person picks something else. */
export type Starting = {
	/** The identifier of the project with that name. */
	findProject: (name: string) => string | undefined;

	/** The project that a new session takes: that of the open session, or the last one used while none is open. */
	projectAfter: (open: Session | undefined) => string | undefined;

	/**
	 * The settings with the model used last where they have none, and with the default effort and mode of that. A host can
	 * give the models of an agent a moment after the agent. A model whose plugin is off counts as none, and the draft shows
	 * it again once the plugin is on.
	 */
	complete: (settings: NewSessionSettings) => NewSessionSettings;

	/** Keeps the model that a session uses, for the next new one (D-0101). */
	remember: (used: UsedModel) => void;

	/** The new session as the list names it. `projectName` is what its project was called, for a host that is away. */
	describe: (settings: NewSessionSettings, projectName?: string) => UnstartedSession;
};

/** Whether an agent can start a session now. */
export function isReady(agent: Agent): boolean {
	return agent.state === "installed";
}

/** The settings with another model, or with the default one of the agent, and with that effort when the model has it. */
export function withModel(
	settings: NewSessionSettings,
	agent: Agent,
	model: AgentModel | undefined = agent.models?.at(0),
	effort?: string,
): NewSessionSettings {
	const keepsEffort = model?.efforts?.some((candidate) => candidate.value === effort) === true;
	const keepsMode = settings.agent === agent.identifier && settings.mode !== undefined;

	return {
		project: settings.project,
		agent: agent.identifier,
		model: model && {
			model: model.value,
			effort: keepsEffort ? effort : (model.defaultEffort ?? model.efforts?.at(0)?.value),
		},

		// The session starts in the mode that the person sees here, also where the settings of a project name another.
		mode: keepsMode ? settings.mode : agent.defaultMode,
	};
}

export function createStarting({ all, agents, projects, hostName }: SessionSource, memory: ModelMemory): Starting {
	const byAge = () => all().toSorted((first, second) => first.ageMinutes - second.ageMinutes);

	const findProject = (name: string) => projects().find((project) => project.name === name)?.identifier;

	return {
		findProject,

		projectAfter: (open) => {
			// Two projects can have the same name, so the name does not say which one it is.
			const { projectIdentifier } = open ?? byAge().find((session) => session.project !== undefined) ?? {};

			return projects().find(({ identifier }) => identifier === projectIdentifier)?.identifier;
		},

		complete: (chosen) => {
			const isOff = agents().some((agent) => agent.identifier === chosen.agent && isAgentOff(agent));
			const settings = isOff ? { project: chosen.project } : chosen;

			if (settings.model) return settings;

			const last = memory.last();
			const ready = agents().filter(isReady);
			const [newest] = byAge();
			const identifiers = settings.agent
				? [settings.agent]
				: [last?.agent, newest && agentIdentifier(newest.agent), ready.at(0)?.identifier];
			const agent = identifiers.flatMap((identifier) => ready.filter((each) => each.identifier === identifier)).at(0);

			if (!agent) return settings;

			const used = agent.identifier === last?.agent ? last : undefined;
			const model = agent.models?.find((candidate) => candidate.value === used?.model?.model);

			return withModel(settings, agent, model, model && used?.model?.effort);
		},

		// The mode is not kept: one that asks for less is a choice for one session.
		remember: ({ agent, model }) => memory.keep({ agent, model }),

		describe: ({ project, agent }, projectName) => {
			const look = projects().find((candidate) => candidate.identifier === project);

			return {
				// A project that went away keeps its identifier as its name, as in a session.
				project: look?.name ?? projectName ?? project,
				projectLook: look,
				title: t("newSession.title"),
				host: hostName(),
				agent: findAgent(agent),
			};
		},
	};
}
