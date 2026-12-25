import type { Accessor } from "nsh";

import { announce, effect, untracked } from "nsh";
import { t } from "nsh/i18n";

import { formatCount } from "../../../sessions/format";

type QueueState = {
	prompts: readonly string[];

	/** Why the queue is paused, in words. */
	paused?: string;
};

/**
 * Screen readers hear once that a prompt waits, that the queue pauses, and that it goes on. What was so as the session came
 * is no news, and there is no state before that.
 */
export function announceQueue(read: Accessor<QueueState | undefined>) {
	let known: QueueState | undefined;

	effect(() => {
		const [before, now] = [known, read()];

		known = now;

		if (!before || !now) return;

		untracked(() => {
			if (now.prompts.some((prompt) => !before.prompts.includes(prompt)))
				announce(t("queue.joined", { count: formatCount(now.prompts.length) }));

			if (now.paused !== undefined && before.paused === undefined) announce(now.paused);

			if (now.paused === undefined && before.paused !== undefined && now.prompts.length > 0)
				announce(t("queue.goesOn"));
		});
	});
}
