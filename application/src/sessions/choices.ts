import type { Session } from "./session";
import type { Agent, SessionSource } from "./source";
import type { NewSessionSettings, Starting } from "./starting";
import type { HostChoice, HostModel, HostOption, HostProject } from "jade-client";

import { optionOf } from "./host-open-session";
import { withModel } from "./starting";

/** The project of a new session, and the others that the person can pick. */
export type ProjectChoice = {
	projects: HostProject[];

	/** The identifier of the one that is picked. A session can run without any. */
	project?: string;

	pick: (project: string | undefined) => void;

	/** The person adds a project, which the session then takes. */
	create: () => void;
};

/** The model that answers and its effort, in one choice (D-0140). */
export type ModelChoice = {
	/** The agents to pick a model of. One that cannot start says what it needs, and its models cannot be picked. */
	agents: Agent[];

	agent?: string;
	model?: HostChoice;
	efforts: HostChoice[];
	effort?: HostChoice;
	pickModel: (agent: Agent, model: HostModel) => void;
	pickEffort: (effort: string) => void;
};

export type ModeChoice = {
	modes: HostChoice[];
	mode: HostChoice;
	pick: (mode: string) => void;
};

/** What the row under a composer shows. What is absent cannot be chosen, and has no control. */
export type ComposerChoices = {
	/** The name of the project of the session. */
	projectName?: string;

	/** A session that started keeps its project, so it has no choice of one. */
	project?: ProjectChoice;

	model?: ModelChoice;
	mode?: ModeChoice;
};

type NewSessionChoicesOptions = {
	settings: NewSessionSettings;
	onChange: (settings: NewSessionSettings) => void;
	onNewProject: () => void;
};

/** What a new session can start with. */
export function newSessionChoices(
	{ agents: allAgents, projects, starting }: Pick<SessionSource, "agents" | "projects"> & { starting: Starting },
	{ settings, onChange, onNewProject }: NewSessionChoicesOptions,
): ComposerChoices {
	const agents = allAgents();
	const agent = agents.find((candidate) => candidate.identifier === settings.agent);
	const model = agent?.models.find((candidate) => candidate.value === settings.model?.model);
	const mode = agent?.modes?.find((candidate) => candidate.value === settings.mode);

	return {
		projectName: starting.describe(settings).project,
		project: {
			projects: projects(),
			project: settings.project ?? undefined,
			pick: (project) => onChange({ ...settings, project }),
			create: onNewProject,
		},
		model: {
			agents,
			agent: agent?.identifier,
			model,
			efforts: model?.efforts ?? [],
			effort: model?.efforts.find((candidate) => candidate.value === settings.model?.effort),
			pickModel: (picked, pickedModel) => onChange(withModel(settings, picked, pickedModel)),
			pickEffort: (effort) => onChange({ ...settings, model: model && { model: model.value, effort } }),
		},
		mode: mode && {
			modes: agent?.modes ?? [],
			mode,
			pick: (picked) => onChange({ ...settings, mode: picked }),
		},
	};
}

type SessionChoicesOptions = {
	session: Session;

	/** The agent of the session in its host. */
	agent: string | undefined;

	onUse: (used: NewSessionSettings) => void;

	/** The person picks a value of an option of the session, such as its model. */
	onChoose: (option: string, value: string) => void;
};

/** What a session that started can change, which is what its agent offers. It keeps its project and its agent. */
export function sessionChoices(
	{ agents, opened }: Pick<SessionSource, "agents" | "opened">,
	{ session, agent, onUse, onChoose }: SessionChoicesOptions,
): ComposerChoices {
	const { project: projectName } = session;
	const current = (option: HostOption | undefined) => option?.choices.find((choice) => choice.value === option.value);
	const held = opened(session.identifier);
	const [modelOption, effortOption, modeOption] = [
		optionOf(held, "model"),
		optionOf(held, "effort"),
		optionOf(held, "mode"),
	];

	const known = agents().find((candidate) => candidate.identifier === agent);
	const mode = current(modeOption);

	return {
		projectName,
		model: modelOption &&
			known && {
				agents: [{ ...known, state: "ready", models: modelOption.choices.map((model) => ({ ...model, efforts: [] })) }],
				agent,
				model: current(modelOption),
				efforts: effortOption?.choices ?? [],
				effort: current(effortOption),
				pickModel: (_, model) => {
					onUse({ agent, model: { model: model.value, effort: effortOption?.value } });
					onChoose(modelOption.identifier, model.value);
				},
				pickEffort: (effort) => {
					if (!effortOption) return;

					onUse({ agent, model: { model: modelOption.value, effort } });
					onChoose(effortOption.identifier, effort);
				},
			},
		mode: modeOption &&
			mode && {
				modes: modeOption.choices,
				mode,
				pick: (picked) => onChoose(modeOption.identifier, picked),
			},
	};
}
