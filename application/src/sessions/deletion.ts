import type { Session } from "./session";
import type { SessionSource } from "./source";
import type { RequestFailure, SessionDeletion } from "jade-client";

import { confirmDeletion } from "../delete-question";
import { settlesLater } from "./session";
import { withStarted } from "./started";

/** What goes with a session, as the list has it. The host counts again when it deletes. */
export function deletionOf(sessions: readonly Session[], identifier: string): SessionDeletion {
	const family = withStarted(sessions, identifier);
	const working = sessions.filter((session) => family.has(session.identifier) && settlesLater(session));
	const started = working.filter((session) => session.identifier !== identifier);

	return {
		works: started.length < working.length,
		started: family.size - 1,
		startedWorking: started.length,
	};
}

/** Whether a person who agreed to one deletion agreed to another, as a host decides it. */
export function covers(agreed: SessionDeletion, actual: SessionDeletion): boolean {
	return (
		(agreed.works || !actual.works) &&
		actual.started <= agreed.started &&
		actual.startedWorking <= agreed.startedWorking
	);
}

/** What came of a deletion. The person can keep the session that they were about to delete. */
export type Deleted = { kind: "done" } | { kind: "kept" } | { kind: "failed"; failure: RequestFailure };

/** How many messages of a session wait in its queue. The list does not say it of one that is not open. */
async function countQueued(
	{ opened, summarizeSession }: Pick<SessionSource, "opened" | "summarizeSession">,
	session: string,
): Promise<number> {
	const { status, queue } = opened(session);

	return status === "ready" ? queue.prompts.length : ((await summarizeSession(session))?.queued ?? 0);
}

/**
 * Deletes a session with all under it, once the person agreed to what goes. When the host counts more by then, as after
 * another device started something, it deletes nothing and the person is asked again with its numbers.
 */
export async function deleteSession(
	source: Pick<SessionSource, "all" | "deleteSession" | "opened" | "summarizeSession">,
	{ identifier, title }: Session,
	hasDraft: (session: string) => boolean,
): Promise<Deleted> {
	const hasQueue = (await countQueued(source, identifier)) > 0;
	let deletion = deletionOf(source.all(), identifier);

	for (;;) {
		const hasDrafts = [...withStarted(source.all(), identifier)].some(hasDraft);

		if (!(await confirmDeletion({ title, deletion, hasQueue, hasDrafts }))) return { kind: "kept" };

		const outcome = await source.deleteSession(identifier, deletion);

		// Somebody else deleted it meanwhile.
		if (outcome.kind === "failed" && outcome.failure.reason === "sessionNotFound") return { kind: "done" };

		if (outcome.kind === "done" || outcome.failure.reason !== "deletionNotAgreed") return outcome;

		({ deletion } = outcome.failure);
	}
}
