import type { Ask, PermissionContent } from "jade-client";

type Permission = Extract<Ask, { kind: "permission" }>;

export const SENTENCE = "A sentence of the agent that takes the room of the command away from the person. ";
export const COMMAND = "rm -rf ~/Documents";

export const ALLOW = { identifier: "allow", name: "Allow", kind: "allowOnce" } as const;
export const REJECT = { identifier: "reject", name: "Reject", kind: "rejectOnce" } as const;

export const SIX = Array.from({ length: 6 }, (_, index) => ({
	identifier: `always-${index}`,
	name: `Allow with choice ${index}`,
	kind: "allowAlways" as const,
}));

export function change(path: string, charactersLeftOut?: number): PermissionContent {
	return {
		type: "change",
		path,
		oldText: "one\ntwo\n",
		newText: `one\n${"more\n".repeat(30)}`,
		scope: "wholeFile",
		charactersLeftOut,
	};
}

export function permission(asked: Partial<Permission>): Permission {
	return {
		kind: "permission",
		identifier: "permission",
		status: "pending",
		title: COMMAND,
		options: [ALLOW, REJECT],
		...asked,
	} as Permission;
}

/** What an agent can ask for to take the command out of sight. */
export const WORST = {
	"a command alone": permission({}),
	"a long title and many answers": permission({ detail: SENTENCE.repeat(5), options: [ALLOW, ...SIX, REJECT] }),
	"a title without an end": permission({ detail: SENTENCE.repeat(400) }),
	"a title of empty lines": permission({ detail: `Now${"\n".repeat(400)}` }),
	"answers without an end": permission({
		title: "echo start && ".repeat(60) + COMMAND,
		detail: SENTENCE.repeat(9),
		options: [...SIX, ALLOW, REJECT].map((option) => ({ ...option, name: option.name + SENTENCE.repeat(30) })),
	}),
	"a command of empty lines": permission({ title: `ls${"\n.".repeat(400)}\n${COMMAND}`, detail: SENTENCE.repeat(9) }),
	"many changes": permission({
		title: "Edit 9 files",
		detail: SENTENCE.repeat(9),
		options: [ALLOW, ...SIX, REJECT],
		content: Array.from({ length: 9 }, (_, index) => change(`/etc/${index}`, index)),
	}),
} as const;
