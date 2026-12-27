import type { HostConnection, RequestFailure } from "jade-client";

import { Host } from "jade-client";

/** Claims the host of this computer for the application. Without one, the connection says why and never changes. */
export async function openHost(): Promise<HostConnection> {
	try {
		return await Host.claim();
	} catch (error) {
		return createLostConnection(error instanceof Error ? error.message : String(error));
	}
}

/** A connection that never comes, and refuses whatever it is asked. */
export function createLostConnection(reason: string): HostConnection {
	const stop = () => {};
	const nothing = () => Promise.resolve();
	const refuse = () =>
		Promise.resolve({ kind: "failed" as const, failure: { reason: "hostAway" } satisfies RequestFailure });

	return {
		onState: (listener) => {
			listener({ kind: "notStarted", reason });

			return stop;
		},
		onAgents: () => stop,
		onPlugins: () => stop,
		onProjects: () => stop,
		onSessions: () => stop,
		onViews: () => stop,
		openSession: () => stop,
		openStarted: () => stop,
		openChanges: () => stop,
		refreshChanges: refuse,
		readChangedFile: refuse,
		summarizeSession: () => Promise.resolve(null),
		createSession: refuse,
		sendPrompt: refuse,
		cancelTurn: refuse,
		cancelStarted: refuse,
		editQueuedPrompt: refuse,
		removeQueuedPrompt: refuse,
		moveQueuedPrompt: refuse,
		sendQueuedPrompt: refuse,
		continueQueue: refuse,
		chooseOption: refuse,
		answerPermission: refuse,
		answerQuestion: refuse,
		settleSession: refuse,
		bringBackSession: refuse,
		refreshAgents: refuse,
		changeSetting: refuse,
		switchPlugin: refuse,
		failedPlugins: refuse,
		addImage: () => Promise.resolve({ kind: "refused", reason: "unreadable" }),
		addImageFiles: () => Promise.resolve([]),
		fitImages: () => Promise.resolve({ images: [], fit: true }),
		forgetImages: nothing,
		readImage: refuse,
		copyImage: refuse,
		searchSessionFiles: refuse,
		searchProjectFiles: refuse,
		saveImage: refuse,
		readDrafts: () => Promise.resolve([]),
		keepDraft: stop,
		removeDraft: stop,
		flushDrafts: nothing,
		onDraftsSaved: () => stop,
		addProject: refuse,
		renameProject: refuse,
		chooseProjectIcon: refuse,
		chooseProjectColor: refuse,
		removeProject: refuse,
		tryAgain: nothing,
		openLog: nothing,
	};
}
