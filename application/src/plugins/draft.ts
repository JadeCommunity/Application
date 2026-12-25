import type { KeptDraft } from "./draft-memory";
import type { RequestOutcome } from "jade-client";
import type { Accessor } from "nsh";

import { cleanup, linkedSignal, signal, untracked } from "nsh";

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

	/** The value of the host, with what stays from the one of the person when they go back to it. */
	discard?: (saved: Value, latest: Value) => Value;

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

	/** Whether something is wrong with it, which `onProblem` told. */
	hasProblem: Accessor<boolean>;

	/** Goes back to the value that the host has. */
	discard: () => void;

	/** Takes the setting back to its default. A setting with several values can show what went away with `shown`. */
	reset: (shown?: Value) => void;

	/** The value that a reset took away, until the person writes another one or leaves the page. */
	replaced: Accessor<{ value: Value } | undefined>;

	/** Sends that value again. */
	bringBack: () => void;
};

/**
 * A setting as the person changes it. What they wrote stays until the host has it, also when that fails, and gives way to
 * a value that comes from somewhere else. What is not sent as its control goes away is sent then. What the host does not
 * take, or cannot get yet, is there with its problem when the person comes back.
 */
export function createDraft<Value>(options: DraftOptions<Value>): Draft<Value> {
	const equals = options.equals ?? Object.is;
	const kept = options.take(untracked(options.saved));
	const replaced = signal<{ value: Value }>();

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
		replaced.set(undefined);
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

	const hasProblem = signal(false);

	const tell = (problem?: string) => {
		hasProblem.set(problem !== undefined);
		options.onProblem(problem);
	};

	kept.listen(tell);

	if (kept.problem !== undefined) tell(kept.problem);

	cleanup(() => {
		kept.listen();
		commit();
	});

	return {
		value,
		write,
		commit,
		isChanged: () => !equals(value(), options.saved()),
		hasProblem,
		discard: () => {
			const saved = untracked(options.saved);

			write(options.discard ? options.discard(saved, kept.latest) : saved);
			kept.report();
		},
		reset: (shown) => {
			const { latest } = kept;

			write(shown ?? untracked(options.fallback));
			kept.toDefault = true;

			if (!equals(latest, kept.latest)) replaced.set({ value: latest });

			void deliver(kept.latest);
		},
		replaced,
		bringBack: () => {
			const last = untracked(replaced);

			if (!last) return;

			write(last.value);

			// It can be brought back again until the host has it, because the host may be away.
			replaced.set(last);
			commit();
		},
	};
}
