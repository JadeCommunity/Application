import type {
	Agent,
	AgentRequest,
	AnsweredRequest,
	ConfigurationOption,
	ControlSource,
	Project,
	SessionStart,
} from "./control-source";
import type { AgentName } from "./session";

import { batch, signal } from "nsh";

import { agentIdentifier } from "./agents";

/** What the samples offer to choose from, and what their agents ask. */
export type ControlData = {
	agents: Agent[];
	projects: Project[];

	/** What "New project" brings, one each time, in the place of a folder that the person picks. */
	newProjects?: Project[];

	/** What the agents wait for, by the identifier of the session. */
	requests?: Readonly<Record<string, AgentRequest[]>>;

	/** What sessions started with. One that is not here has the first model of its agent. */
	starts?: Readonly<Record<string, SessionStart>>;
};

/** What the sessions of the samples need of the turn of one. */
type Turns = {
	/** The agent of a session goes on with its turn. */
	resume: (session: string) => void;

	/** The agent waits for the person. */
	wait: (session: string) => void;

	/** The turn of a session ended. */
	end: (session: string) => void;

	agentOf: (session: string) => AgentName;
};

/** Controls that live in the application alone, with what only a test does to them. */
export type SampleControls = ControlSource & {
	/** Gives a session that starts what the person chose for it. */
	start: (session: string, start: SessionStart) => void;

	/** The agent of a session asks for one thing more. */
	ask: (session: string, request: AgentRequest) => void;

	/** Another client answers the first request of a session. */
	answerElsewhere: (session: string, name?: string) => void;

	/** Whether every change fails from now on, as with a host that is away. */
	setFailing: (failing: boolean) => void;
};

export function createSampleControls(data: ControlData, turns: Turns): SampleControls {
	const projects = signal(data.projects);
	const starts = signal<ReadonlyMap<string, SessionStart>>(new Map(Object.entries(data.starts ?? {})));
	const waiting = signal<ReadonlyMap<string, AgentRequest[]>>(new Map(Object.entries(data.requests ?? {})));
	const answered = signal<ReadonlyMap<string, AnsweredRequest>>(new Map());
	const newProjects = [...(data.newProjects ?? [])];
	let isFailing = false;

	const requests = (session: string) => waiting().get(session) ?? [];

	/** Runs a change as a host does: its answer comes after this turn of the engine. */
	const change = async (run: () => void) => {
		await Promise.resolve();

		if (isFailing) throw new Error("The host is away.");

		batch(run);
	};

	/** What a session runs with. */
	const startOf = (session: string): SessionStart =>
		starts().get(session) ?? { agent: agentIdentifier(turns.agentOf(session)) ?? "" };

	const options = (session: string): ConfigurationOption[] => {
		const start = startOf(session);
		const agent = data.agents.find((candidate) => candidate.identifier === start.agent);
		const model = agent?.models.find((candidate) => candidate.value === start.model) ?? agent?.models.at(0);
		const effort = start.effort ?? model?.defaultEffort ?? model?.efforts.at(0)?.value;
		const mode = start.mode ?? agent?.modes?.at(0)?.value;
		const list: ConfigurationOption[] = [];

		if (agent && model)
			list.push({ identifier: "model", category: "model", currentValue: model.value, choices: agent.models });

		if (model && effort !== undefined && model.efforts.length > 0)
			list.push({ identifier: "effort", category: "thinkingLevel", currentValue: effort, choices: model.efforts });

		if (agent?.modes && mode !== undefined)
			list.push({ identifier: "mode", category: "mode", currentValue: mode, choices: agent.modes });

		return list;
	};

	const takeAway = (session: string, identifier: string) => {
		const rest = requests(session).filter((request) => request.identifier !== identifier);

		waiting.update((current) => new Map(current).set(session, rest));

		if (rest.length === 0) turns.resume(session);
	};

	const setStart = (session: string, start: SessionStart) =>
		starts.update((current) => new Map(current).set(session, start));

	return {
		agents: () => data.agents,
		projects,
		newProject: async () => {
			const project = newProjects.shift();

			await change(() => {
				if (project) projects.update((current) => [...current, project]);
			});

			return project;
		},
		options,
		setOption: (session, option, value) =>
			change(() => {
				const start = startOf(session);

				if (option === "effort") return setStart(session, { ...start, effort: value });

				if (option === "mode") return setStart(session, { ...start, mode: value });

				// The effort stays when the other model takes it too.
				const agent = data.agents.find((candidate) => candidate.identifier === start.agent);
				const model = agent?.models.find((candidate) => candidate.value === value);
				const effort = options(session).find((candidate) => candidate.identifier === "effort")?.currentValue;
				const keepsEffort = model?.efforts.some((candidate) => candidate.value === effort) === true;

				setStart(session, { ...start, model: value, effort: keepsEffort ? effort : undefined });
			}),
		requests,
		answerPermission: (session, request) => change(() => takeAway(session, request)),
		answerQuestion: (session, question) => change(() => takeAway(session, question)),
		answeredElsewhere: (session) => answered().get(session),
		cancel: (session) =>
			change(() => {
				waiting.update((current) => new Map(current).set(session, []));
				turns.end(session);
			}),
		start: setStart,
		ask: (session, request) =>
			batch(() => {
				waiting.update((current) => new Map(current).set(session, [...requests(session), request]));
				turns.wait(session);
			}),
		answerElsewhere: (session, name) => {
			const [request] = requests(session);

			batch(() => {
				answered.update((current) =>
					new Map(current).set(session, { identifier: request.identifier, answeredBy: { name } }),
				);

				takeAway(session, request.identifier);
			});
		},
		setFailing: (failing) => {
			isFailing = failing;
		},
	};
}
