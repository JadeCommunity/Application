import type { KeptDraft } from "./draft-memory";
import type { RequestOutcome } from "jade-client";
import type { Accessor } from "nsh";

import { cleanup, linkedSignal, untracked } from "nsh";

import { explainFailure } from "../sessions/failures";

type DraftOptions<Value> = {
	/** The value that the host has. */
	saved: Accessor<Value>;

	/** The value without a change of anyone. */
	fallback: Accessor<Value>;

	/** Gives what the person made of the setting before, or a draft without a change. */
	take: (saved: Value) => KeptDraft<Value>;

	equals?: (one: Value, other: Value) => boolean;

	/** Why a value cannot be sent, for the person. */
	check?: (value: Value) => string | undefined;

	/** Sends a value to the host, or takes the setting back to its default without one. */
	send: (value?: Value) => Promise<RequestOutcome>;

	/** Tells what is wrong with the value, or that nothing is. */
	onProblem: (problem?: string) => void;
};

/** What the person makes of a setting, before and while it goes to the host. */
export type Draft<Value> = {
	value: Accessor<Value>;
	write: (value: Value) => void;

	/** Sends what the person wrote, when it is another value and one that can be sent. */
	commit: () => void;

	/** Whether it is another value than the one that the host has. */
	isChanged: Accessor<boolean>;

	/** Goes back to the value that the host has. */
	discard: () => void;

	/** Takes the setting back to its default. */
	reset: () => void;
};

/**
 * A setting as the person changes it. What they wrote stays until the host has it, also when that fails, and gives way to
 * a value that comes from somewhere else. What is not sent as its control goes away is sent then. What the host does not
 * take, or cannot get yet, is there with its problem when the person comes back.
 */
export function createDraft<Value>(options: DraftOptions<Value>): Draft<Value> {
	const equals = options.equals ?? Object.is;
	const kept = options.take(untracked(options.saved));

	const value = linkedSignal(() => {
		const next = options.saved();

		if (!equals(next, kept.known)) {
			kept.known = next;

			// What the person wrote after what they sent stays.
			const isOwn = kept.sending !== undefined && equals(next, kept.sending.value);

			if (!isOwn && !equals(next, kept.latest)) kept.latest = next;
		}

		return kept.latest;
	});

	const write = (next: Value) => {
		kept.latest = next;
		kept.toDefault = false;
		value.set(next);
	};

	const deliver = async (sent: Value) => {
		const delivery = { value: sent };
		kept.sending = delivery;
		kept.report();

		const outcome = await options.send(kept.toDefault ? undefined : sent);

		if (kept.sending !== delivery) return;

		kept.sending = undefined;

		if (outcome.kind === "failed") return kept.report(explainFailure({ action: "setting", reason: outcome.failure }));

		kept.known = sent;
		kept.toDefault = false;
	};

	const commit = () => {
		const { known, latest, sending, toDefault } = kept;

		if (sending && equals(latest, sending.value)) return;

		if (!sending && !toDefault && equals(latest, known)) return kept.report();

		const problem = options.check?.(latest);

		if (problem !== undefined) return kept.report(problem);

		void deliver(latest);
	};

	// The value came from somewhere else while the person was away, and nothing is wrong with that one.
	const left = kept.latest;

	if (untracked(value) !== left) kept.report();

	kept.listen(options.onProblem);

	if (kept.problem !== undefined) options.onProblem(kept.problem);

	cleanup(() => {
		kept.listen();
		commit();
	});

	return {
		value,
		write,
		commit,
		isChanged: () => !equals(value(), options.saved()),
		discard: () => {
			write(untracked(options.saved));
			kept.report();
		},
		reset: () => {
			write(untracked(options.fallback));
			kept.toDefault = true;
			void deliver(kept.latest);
		},
	};
}
