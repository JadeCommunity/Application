import type { HostDraft } from "jade-client";
import type { Accessor } from "nsh";

/** Where the drafts stay after the window closes. The person never waits for it. */
export type DraftStore = {
	/** What is there. The images of each draft can go into a prompt, as those that the person adds now. */
	read: () => Promise<readonly HostDraft[]>;

	/** Keeps a draft in the place of the last one of its session. */
	keep: (draft: HostDraft) => void;

	remove: (session: string) => void;

	/** Resolves once every change is there, or was not taken. */
	flush: () => Promise<void>;

	/** Whether every change is there, except those of the last moment. */
	isSaved: Accessor<boolean>;
};

/** Keeps the drafts for as long as the application runs. */
export function createMemoryStore(kept: readonly HostDraft[] = []): DraftStore {
	const drafts = new Map(kept.map((draft) => [draft.identifier, draft]));

	return {
		read: () => Promise.resolve([...drafts.values()]),
		keep: (draft) => void drafts.set(draft.identifier, draft),
		remove: (session) => void drafts.delete(session),
		flush: () => Promise.resolve(),
		isSaved: () => true,
	};
}
