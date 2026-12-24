import type { RequestOutcome } from "jade-client";
import type { Accessor } from "nsh";

import { cleanup, linkedSignal, untracked } from "nsh";

import { explainFailure } from "../sessions/failures";

type DraftOptions<Value> = {
	/** The value that the host has. */
	saved: Accessor<Value>;

	/** The value without a change of anyone. */
	fallback: Accessor<Value>;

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
 * a value that comes from somewhere else. What is not sent as its control goes away is sent then.
 */
export function createDraft<Value>(options: DraftOptions<Value>): Draft<Value> {
	const equals = options.equals ?? Object.is;

	// The value that the host had last, what shows, and what is on its way.
	let known = untracked(options.saved);
	let latest = known;
	let sending: { value: Value } | undefined;
	let isGone = false;

	const value = linkedSignal(() => {
		const next = options.saved();

		if (!equals(next, known)) {
			known = next;

			// What the person wrote after what they sent stays.
			const isOwn = sending !== undefined && equals(next, sending.value);

			if (!isOwn && !equals(next, latest)) latest = next;
		}

		return latest;
	});

	const report = (problem?: string) => {
		if (!isGone) options.onProblem(problem);
	};

	const write = (next: Value) => {
		latest = next;
		value.set(next);
	};

	const deliver = async (sent: Value, isDefault: boolean) => {
		const delivery = { value: sent };
		sending = delivery;
		report();

		const outcome = await options.send(isDefault ? undefined : sent);

		if (sending !== delivery) return;

		sending = undefined;

		if (outcome.kind === "failed") return report(explainFailure({ action: "setting", reason: outcome.failure }));

		known = sent;
	};

	const commit = () => {
		if (sending && equals(latest, sending.value)) return;

		if (!sending && equals(latest, known)) return report();

		const problem = options.check?.(latest);

		if (problem !== undefined) return report(problem);

		void deliver(latest, false);
	};

	cleanup(() => {
		isGone = true;
		commit();
	});

	return {
		value,
		write,
		commit,
		isChanged: () => !equals(value(), options.saved()),
		discard: () => {
			write(untracked(options.saved));
			report();
		},
		reset: () => {
			const fallback = untracked(options.fallback);

			write(fallback);
			void deliver(fallback, true);
		},
	};
}
