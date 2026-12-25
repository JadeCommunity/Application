import type { DraftStore } from "../../src/sessions/draft-store";
import type { HostDraft } from "jade-client";

import { signal, Storage } from "nsh";

/** The key of the drafts in the storage of NSH, which a test hands from one application to the next. */
const KEY = "drafts";

/** The storage of NSH in the place of the disk. A test says with `setSaved` whether the disk took the last change. */
export async function openStorage(): Promise<DraftStore & { setSaved: (isSaved: boolean) => void }> {
	const kept = new Map(
		(JSON.parse((await Storage.getItem(KEY)) ?? "[]") as HostDraft[]).map(
			(draft) => [draft.identifier, draft] as const,
		),
	);

	const isSaved = signal(true);
	const save = () => void Storage.setItem(KEY, JSON.stringify([...kept.values()]));

	return {
		read: () => Promise.resolve([...kept.values()]),
		keep: (draft) => {
			kept.set(draft.identifier, draft);
			save();
		},
		remove: (session) => {
			kept.delete(session);
			save();
		},
		flush: () => Promise.resolve(),
		isSaved,
		setSaved: (saved) => isSaved.set(saved),
	};
}
