import { announce, signal } from "nsh";

/** What the person made of a setting. It outlives the control that shows it, until the host has it. */
export type KeptDraft<Value> = {
	/** The value that the host had last, and the one that the person sees. */
	known: Value;
	latest: Value;

	/** Whether the person asked for the default, which the host takes without a value. */
	toDefault: boolean;

	/** What is on its way to the host. */
	sending?: { value: Value };

	/** Why the host does not have what the person wrote. It never holds a value of a variable. */
	readonly problem: string | undefined;

	/** Tells what is wrong, or that nothing is, to the control in front, or to the person when they left it. */
	report: (problem?: string) => void;

	/** The control that shows the draft hears of its problems from here on, and without a listener none does. */
	listen: (onProblem?: (problem?: string) => void) => void;
};

/** The drafts of the settings of every plugin. They stay in memory alone, because a value can be a secret. */
export type DraftMemory = {
	/** The draft of a setting as the person left it, when the host does not have it, and otherwise a new one. */
	take: <Value>(plugin: string, setting: string, saved: Value) => KeptDraft<Value>;

	/** Whether the host does not have something that the person wrote in the settings of a plugin. */
	hasProblem: (plugin: string) => boolean;
};

export function createDraftMemory(): DraftMemory {
	const drafts = new Map<string, KeptDraft<unknown>>();
	const problems = signal<readonly { plugin: string; setting: string }[]>([]);

	const create = <Value>(plugin: string, setting: string, saved: Value): KeptDraft<Value> => {
		let problem: string | undefined;
		let tell: ((problem?: string) => void) | undefined;

		return {
			known: saved,
			latest: saved,
			toDefault: false,
			get problem() {
				return problem;
			},
			report: (next) => {
				if ((next === undefined) !== (problem === undefined))
					problems.update((current) => {
						const others = current.filter((other) => other.plugin !== plugin || other.setting !== setting);

						return next === undefined ? others : [...others, { plugin, setting }];
					});

				problem = next;

				if (tell) return tell(next);

				if (next !== undefined) announce(next);
			},
			listen: (onProblem) => (tell = onProblem),
		};
	};

	return {
		take: <Value>(plugin: string, setting: string, saved: Value) => {
			const key = `${plugin}/${setting}`;
			const kept = drafts.get(key);

			if (kept && (kept.problem !== undefined || kept.sending)) return kept as KeptDraft<Value>;

			const draft = create(plugin, setting, saved);
			drafts.set(key, draft as KeptDraft<unknown>);

			return draft;
		},
		hasProblem: (plugin) => problems().some((problem) => problem.plugin === plugin),
	};
}
