import type { ProjectLook } from "./project-look";
import type { Session } from "./session";
import type { SessionSource } from "./source";
import type { NewSessionSettings, Starting, UsedModel } from "./starting";
import type { Agent, AgentModel, ConfigurationOptionChoice, Project, SelectControl } from "jade-client";

import { optionOf } from "./host-open-session";
import { withModel } from "./starting";

/** The project of a new session, and the others that the person can pick. */
export type ProjectChoice = {
	projects: Project[];

	/** The identifier of the one that is picked. A session can run without any. */
	project?: string;

	/** Its name. */
	name?: string;

	/** What its mark is drawn from. */
	look?: ProjectLook;

	pick: (project: string | undefined) => void;

	/** The person adds a project, which the session then takes. */
	create: () => void;
};

/** The media types of the images that a model takes in a prompt. Without any, it takes no images. */
export type ImagesTaken = readonly string[];

/** Has the host look for its agents again, after the person installed one or signed in to one. */
export type AgentRefresh = { isRunning: boolean; run: () => void };

/** The model that answers and its effort, in one choice (D-0140). */
export type ModelChoice = {
	/** The agents to pick a model of. One that cannot start says what it needs, and its models cannot be picked. */
	agents: Agent[];

	agent?: string;
	model?: ConfigurationOptionChoice;
	efforts: ConfigurationOptionChoice[];
	effort?: ConfigurationOptionChoice;

	/** The images that the model takes. It is absent while nobody knows the model. */
	images?: ImagesTaken;

	pickModel: (agent: Agent, model: AgentModel) => void;
	pickEffort: (effort: string) => void;

	/** There is none where no other agent can be picked. */
	refresh?: AgentRefresh;
};

export type ModeChoice = {
	modes: ConfigurationOptionChoice[];

	/** There is none when the agent does not say in which one it starts. */
	mode?: ConfigurationOptionChoice;
	pick: (mode: string) => void;
};

/** What the row under a composer shows. What is absent cannot be chosen, and has no control. */
export type ComposerChoices = {
	/** A session that started keeps its project, which the header shows, so it has no choice of one. */
	project?: ProjectChoice;

	model?: ModelChoice;
	mode?: ModeChoice;
};

type NewSessionChoicesOptions = {
	settings: NewSessionSettings;
	onChange: (settings: NewSessionSettings) => void;
	onNewProject: () => void;
	refresh: AgentRefresh;
};

/** What a new session can start with. */
export function newSessionChoices(
	{ agents: allAgents, projects, starting }: Pick<SessionSource, "agents" | "projects"> & { starting: Starting },
	{ settings, onChange, onNewProject, refresh }: NewSessionChoicesOptions,
): ComposerChoices {
	const agents = allAgents();
	const agent = agents.find((candidate) => candidate.identifier === settings.agent);
	const model = agent?.models?.find((candidate) => candidate.value === settings.model?.model);
	const described = starting.describe(settings);

	return {
		project: {
			projects: projects(),
			project: settings.project,
			name: described.project,
			look: described.projectLook,
			pick: (project) => onChange({ ...settings, project }),
			create: onNewProject,
		},
		model:
			agents.length > 0
				? {
						agents,
						agent: agent?.identifier,
						model,
						efforts: model?.efforts ?? [],
						effort: model?.efforts?.find((candidate) => candidate.value === settings.model?.effort),
						images: imagesTaken(model),
						pickModel: (picked, pickedModel) => onChange(withModel(settings, picked, pickedModel)),
						refresh,
						pickEffort: (effort) => onChange({ ...settings, model: model && { model: model.value, effort } }),
					}
				: undefined,
		mode:
			agent?.modes && agent.modes.length > 0
				? {
						modes: agent.modes,
						mode: agent.modes.find((candidate) => candidate.value === settings.mode),
						pick: (picked) => onChange({ ...settings, mode: picked }),
					}
				: undefined,
	};
}

/**
 * The images that a model takes, by the rule of `images_taken` in `jade-protocol`, which the host refuses by: what the
 * session says of its model counts first, and then what the agent says of it in the list. Who says nothing takes none.
 */
function imagesTaken(...models: (Pick<ConfigurationOptionChoice, "images"> | undefined)[]): ImagesTaken | undefined {
	const known = models.filter((model) => model !== undefined);

	return known.length > 0 ? (known.find((model) => model.images)?.images?.mediaTypes ?? []) : undefined;
}

type SessionChoicesOptions = {
	session: Session;

	/** The agent of the session in its host. */
	agent: string | undefined;

	onUse: (used: UsedModel) => void;

	/** The person picks a value of an option of the session, such as its model. */
	onChoose: (option: string, value: string) => void;
};

/** What a session that started can change, which is what its agent offers. It keeps its project and its agent. */
export function sessionChoices(
	{ agents, opened }: Pick<SessionSource, "agents" | "opened">,
	{ session, agent, onUse, onChoose }: SessionChoicesOptions,
): ComposerChoices {
	const current = (option: SelectControl | undefined) =>
		option?.choices.find((choice) => choice.value === option.currentValue);

	const held = opened(session.identifier);
	const [modelOption, effortOption, modeOption] = [
		optionOf(held, "model"),
		optionOf(held, "thinkingLevel"),
		optionOf(held, "mode"),
	];

	const known = agents().find((candidate) => candidate.identifier === agent);

	return {
		model: modelOption &&
			known && {
				agents: [{ ...known, state: "installed", models: modelOption.choices }],
				agent,
				model: current(modelOption),
				efforts: effortOption?.choices ?? [],
				effort: current(effortOption),
				images: imagesTaken(
					current(modelOption),
					known.models?.find((model) => model.value === modelOption.currentValue),
				),
				pickModel: (_, model) => {
					onUse({ agent: known.identifier, model: { model: model.value, effort: effortOption?.currentValue } });
					onChoose(modelOption.identifier, model.value);
				},
				pickEffort: (effort) => {
					if (!effortOption) return;

					onUse({ agent: known.identifier, model: { model: modelOption.currentValue, effort } });
					onChoose(effortOption.identifier, effort);
				},
			},
		mode: modeOption && {
			modes: modeOption.choices,
			mode: current(modeOption),
			pick: (picked) => onChoose(modeOption.identifier, picked),
		},
	};
}
