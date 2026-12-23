export type AgentName = "claudeCode" | "pi";

/** `waiting` needs the person, `working` runs a turn, and `settled` does neither. */
export type SessionState = "waiting" | "working" | "settled";

export type Message = {
	identifier: string;
	role: "person" | "agent";
	text: string;
};

export type Session = {
	identifier: string;
	project: string;
	title: string;
	host: string;
	agent: AgentName;
	state: SessionState;
	age: string;
	linesAdded: number;
	linesRemoved: number;
	transcript: Message[];
};
