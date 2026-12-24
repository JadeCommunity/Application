import type { Accessor } from "nsh";

// The names and the shapes are those of `jade-protocol`, so that the bridge to a host only has to hand its values over.

/** A value as the agent knows it, with its name for the person. */
export type Choice = {
	value: string;
	name: string;
	description?: string;
};

export type AgentModel = Choice & {
	/** How much the model can reason, in the order of the agent. Empty when there is nothing to choose. */
	efforts: Choice[];

	/** The effort that the agent takes when the person picks none. */
	defaultEffort?: string;
};

export type AgentState = "installed" | "missing" | "signInRequired" | "versionUnsupported";

export type Agent = {
	identifier: string;
	name: string;

	/** Only an installed agent can start a session. */
	state: AgentState;

	/** What the person can do about another state. */
	hint?: string;

	models: AgentModel[];

	/**
	 * The permission modes that a new session can start in, the default one first. The protocol gives them only once a
	 * session runs, as an option of category `mode`, so a host leaves them out and a new session has no such control.
	 */
	modes?: Choice[];
};

export type Project = {
	identifier: string;
	name: string;

	/** The absolute path of its folder on the host. */
	folder: string;

	/** No session starts in a project whose folder is gone. */
	folderExists: boolean;
};

/** Something of a running session that its agent lets the person choose. */
export type ConfigurationOption = {
	identifier: string;
	category: "model" | "mode" | "thinkingLevel";
	currentValue: string;
	choices: Choice[];
};

/** What a session starts with, as `session/create` takes it. A session without a project runs in a temporary folder. */
export type SessionStart = {
	project?: string;
	agent: string;
	model?: string;
	effort?: string;

	/** One of the `modes` of its agent. */
	mode?: string;
};

export type PermissionOption = {
	identifier: string;
	name: string;
	kind: "allowOnce" | "allowAlways" | "rejectOnce" | "rejectAlways";
};

export type PermissionRequest = {
	kind: "permission";
	identifier: string;

	/** What the agent wants to do, such as the whole command that it wants to run. */
	title: string;

	/** The tool call that needs the permission, which says in a few words what it is for. */
	toolCall?: { identifier: string; title: string };

	options: PermissionOption[];
};

export type QuestionOption = {
	identifier: string;
	label: string;
	description?: string;
};

/** How the person answers a question. */
export type QuestionInput =
	| { type: "choice"; options: QuestionOption[]; multiple: boolean }
	| { type: "confirmation" }
	| { type: "text"; multiline: boolean; placeholder?: string; initialText?: string };

export type Question = {
	kind: "question";
	identifier: string;
	title: string;
	detail?: string;
	input: QuestionInput;
};

/** What an agent waits for the person to answer. */
export type AgentRequest = PermissionRequest | Question;

/** The answer to a question. Its type is that of the input, or `dismissed` when the person closes the question. */
export type QuestionAnswer =
	| { type: "choice"; options: string[] }
	| { type: "confirmation"; confirmed: boolean }
	| { type: "text"; text: string }
	| { type: "dismissed" };

/** A request that another client answered. */
export type AnsweredRequest = {
	identifier: string;

	/** The client, with the name that it gave the host, if it gave one. */
	answeredBy: { name?: string };
};

/**
 * What the composer lets the person choose and answer, from the same place as the sessions. The functions that ask for a
 * change reject when it did not happen, and what they changed comes through the accessors.
 */
export type ControlSource = {
	/** The agents of the host with their models, whether they can start a session or not. */
	agents: Accessor<Agent[]>;

	projects: Accessor<Project[]>;

	/** Lets the person pick a folder and adds it as a project. It gives nothing when they pick none. */
	newProject: () => Promise<Project | undefined>;

	/** What the person can choose in a session that has started. */
	options: (session: string) => ConfigurationOption[];
	setOption: (session: string, option: string, value: string) => Promise<void>;

	/** What the agent of a session waits for, the oldest first. */
	requests: (session: string) => AgentRequest[];
	answerPermission: (session: string, request: string, option: string) => Promise<void>;
	answerQuestion: (session: string, question: string, answer: QuestionAnswer) => Promise<void>;

	/** The last request of a session that another client answered. */
	answeredElsewhere: (session: string) => AnsweredRequest | undefined;

	/** Ends the turn of a session, and what it waits for. */
	cancel: (session: string) => Promise<void>;
};
