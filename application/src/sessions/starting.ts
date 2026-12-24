import type { Agent, AgentModel, SessionStart } from "./control-source";
import type { Session, UnstartedSession } from "./session";
import type { SessionSource } from "./source";

import { t } from "nsh/i18n";

import { agentIdentifier, findAgent } from "./agents";

/** What a new session starts with so far. It has no agent while the host has none that can start. */
export type NewSessionSettings = Partial<SessionStart>;

/** How new sessions start: in which project, and with what until the person picks something else. */
export type Starting = {
	/** The identifier of the project with that name. */
	findProject: (name: string) => string | undefined;

	/** The project that a new session takes: that of the open session, or the last one used while none is open. */
	projectAfter: (open: Session | undefined) => string | undefined;

	/** The settings with the model used last where they have no agent, and with the default effort and mode of that. */
	complete: (settings: NewSessionSettings) => NewSessionSettings;

	/** Keeps the model that a session uses, for the next new one (D-0101). */
	remember: (used: NewSessionSettings) => void;

	/** The new session as the list names it. */
	describe: (settings: NewSessionSettings) => UnstartedSession;
};

/** Whether an agent can start a session now. */
export function isReady(agent: Agent): boolean {
	return agent.state === "installed";
}

/** The settings with another model, or with the default one of the agent. The effort stays when that model takes it. */
export function withModel(
	settings: NewSessionSettings,
	agent: Agent,
	model: AgentModel | undefined = agent.models.at(0),
): NewSessionSettings {
	const { effort } = settings;
	const keepsEffort = model?.efforts.some((candidate) => candidate.value === effort) === true;
	const keepsMode = settings.agent === agent.identifier && settings.mode !== undefined;

	return {
		project: settings.project,
		agent: agent.identifier,
		model: model?.value,
		effort: keepsEffort ? effort : (model?.defaultEffort ?? model?.efforts.at(0)?.value),
		mode: keepsMode ? settings.mode : agent.modes?.at(0)?.value,
	};
}

export function createStarting({ all, controls, hostName }: SessionSource): Starting {
	let last: NewSessionSettings | undefined;

	const byAge = () => all().toSorted((first, second) => first.ageMinutes - second.ageMinutes);

	const findProject = (name: string) => {
		if (controls) return controls.projects().find((project) => project.name === name)?.identifier;

		return all().some((session) => session.project === name) ? name : undefined;
	};

	return {
		findProject,

		projectAfter: (open) => {
			const { project } = open ?? byAge().find((session) => session.project !== undefined) ?? {};

			return project === undefined ? undefined : findProject(project);
		},

		complete: (settings) => {
			if (settings.agent !== undefined) return settings;

			const ready = controls?.agents().filter(isReady) ?? [];
			const [newest] = byAge();
			const identifiers = [last?.agent, newest && agentIdentifier(newest.agent), ready.at(0)?.identifier];
			const agent = identifiers.flatMap((identifier) => ready.filter((each) => each.identifier === identifier)).at(0);

			if (!agent) return settings;

			// The mode is not kept: one that asks for less is a choice for one session.
			const used = agent.identifier === last?.agent ? last : undefined;
			const model = agent.models.find((candidate) => candidate.value === used?.model);

			return withModel({ ...settings, effort: used?.effort }, agent, model);
		},

		remember: (used) => {
			last = used;
		},

		describe: ({ project, agent }) => ({
			// A project that went away keeps its identifier as its name, as in a session.
			project: controls?.projects().find((candidate) => candidate.identifier === project)?.name ?? project,
			title: t("newSession.title"),
			host: hostName(),
			agent: findAgent(agent),
		}),
	};
}
