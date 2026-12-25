import type { DraftStore } from "./draft-store";
import type { HostConnection } from "jade-client";

import { signal } from "nsh";

/** The drafts on the disk of this device, which `jade-client` writes. */
export function createHostDrafts(connection: HostConnection): DraftStore {
	const isSaved = signal(true);

	connection.onDraftsSaved((saved) => isSaved.set(saved));

	return {
		read: () => connection.readDrafts(),
		keep: (draft) => connection.keepDraft(draft),
		remove: (session) => connection.removeDraft(session),
		flush: () => connection.flushDrafts(),
		isSaved,
	};
}
