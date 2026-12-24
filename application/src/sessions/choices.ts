import type { Agent, AgentModel, Choice, ConfigurationOption, ControlSource, Project } from "./control-source";
import type { Session } from "./session";
import type { NewSessionSettings, Starting } from "./starting";

import { withModel } from "./starting";

/** The project of a new session, and the others that the person can pick. */
export type ProjectChoice = {
	projects: Project[];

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
	model?: Choice;
	efforts: Choice[];
	effort?: Choice;
	pickModel: (agent: Agent, model: AgentModel) => void;
	pickEffort: (effort: string) => void;
};

export type ModeChoice = {
	modes: Choice[];
	mode: Choice;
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

/** A change that did not happen, by what the person asked for. */
export type ChoiceFailure = "project" | "option" | "stop";

type NewSessionChoicesOptions = {
	settings: NewSessionSettings;
	onChange: (settings: NewSessionSettings) => void;
	onNewProject: () => void;
};

/** What a new session can start with. */
export function newSessionChoices(
	{ controls, starting }: { controls?: ControlSource; starting: Starting },
	{ settings, onChange, onNewProject }: NewSessionChoicesOptions,
): ComposerChoices {
	const projectName = starting.describe(settings).project;

	if (!controls) return { projectName };

	const agents = controls.agents();
	const agent = agents.find((candidate) => candidate.identifier === settings.agent);
	const model = agent?.models.find((candidate) => candidate.value === settings.model);
	const mode = agent?.modes?.find((candidate) => candidate.value === settings.mode);

	return {
		projectName,
		project: {
			projects: controls.projects(),
			project: settings.project,
			pick: (project) => onChange({ ...settings, project }),
			create: onNewProject,
		},
		model: {
			agents,
			agent: agent?.identifier,
			model,
			efforts: model?.efforts ?? [],
			effort: model?.efforts.find((candidate) => candidate.value === settings.effort),
			pickModel: (picked, pickedModel) => onChange(withModel(settings, picked, pickedModel)),
			pickEffort: (effort) => onChange({ ...settings, effort }),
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

	/** A change did not happen, or another one is on its way and the last failure is over. */
	onFailureChange: (failure: ChoiceFailure | undefined) => void;
};

/** What a session that started can change, which is what its agent offers. It keeps its project and its agent. */
export function sessionChoices(
	controls: ControlSource | undefined,
	{ session, agent, onUse, onFailureChange }: SessionChoicesOptions,
): ComposerChoices {
	const { project: projectName } = session;

	if (!controls) return { projectName };

	const options = controls.options(session.identifier);
	const find = (category: ConfigurationOption["category"]) => options.find((option) => option.category === category);
	const current = (option: ConfigurationOption | undefined) =>
		option?.choices.find((choice) => choice.value === option.currentValue);

	const set = (option: ConfigurationOption | undefined, value: string) => {
		if (!option) return;

		onFailureChange(undefined);
		controls.setOption(session.identifier, option.identifier, value).catch(() => onFailureChange("option"));
	};

	const [modelOption, effortOption, modeOption] = [find("model"), find("thinkingLevel"), find("mode")];
	const known = controls.agents().find((candidate) => candidate.identifier === agent);
	const mode = current(modeOption);

	return {
		projectName,
		model: modelOption &&
			known && {
				agents: [
					{ ...known, state: "installed", models: modelOption.choices.map((model) => ({ ...model, efforts: [] })) },
				],
				agent,
				model: current(modelOption),
				efforts: effortOption?.choices ?? [],
				effort: current(effortOption),
				pickModel: (_, model) => {
					onUse({ agent, model: model.value, effort: effortOption?.currentValue });
					set(modelOption, model.value);
				},
				pickEffort: (effort) => {
					onUse({ agent, model: modelOption.currentValue, effort });
					set(effortOption, effort);
				},
			},
		mode: mode && { modes: modeOption?.choices ?? [], mode, pick: (picked) => set(modeOption, picked) },
	};
}
