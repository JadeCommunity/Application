import type { WaitingPrompt } from "../../../sessions/queue";
import type { Accessor } from "nsh";

import { computed, signal } from "nsh";

/**
 * The prompts that the person removed. Each keeps its row until the pointer and the keyboard leave the list, so that the
 * same button takes a wrong one back and no other row comes under it (D-0141).
 */
export type RemovedPrompts = {
	/** The rows from the top: those that wait, with the removed ones in their old places. */
	rows: Accessor<readonly string[]>;

	/** A prompt that is only a row now. */
	find: (key: string) => WaitingPrompt | undefined;

	/** Keeps the row of a prompt that is about to go. */
	keep: (prompt: WaitingPrompt) => void;

	/** Lets one row go, or all of them. */
	forget: (key?: string) => void;
};

type RemovedPromptsOptions = {
	waiting: Accessor<readonly string[]>;

	/** Whether the agent got a prompt, which nobody removed then. */
	isSent: (prompt: string) => boolean;
};

export function createRemovedPrompts({ waiting, isSent }: RemovedPromptsOptions): RemovedPrompts {
	/** With the place that each had, from 0. */
	const kept = signal<readonly { prompt: WaitingPrompt; place: number }[]>([]);

	const removed = computed(() =>
		kept().filter(({ prompt }) => !waiting().includes(prompt.identifier) && !isSent(prompt.identifier)),
	);

	const rows = computed(
		() => {
			const shown = [...waiting()];

			for (const { prompt, place } of removed().toSorted((first, second) => first.place - second.place))
				shown.splice(place, 0, prompt.identifier);

			return shown;
		},
		{ equals: (previous, next) => previous.length === next.length && next.every((key, at) => key === previous[at]) },
	);

	return {
		rows,
		find: (key) => removed().find(({ prompt }) => prompt.identifier === key)?.prompt,
		keep: (prompt) => {
			const place = rows().indexOf(prompt.identifier);

			kept.update((current) => [
				...current.filter((other) => other.prompt.identifier !== prompt.identifier),
				{ prompt, place },
			]);
		},
		forget: (key) => {
			if (kept().length > 0)
				kept.update((current) => (key === undefined ? [] : current.filter(({ prompt }) => prompt.identifier !== key)));
		},
	};
}
