/** What `jade-client` brings of a list: the items that are new or different, and the identifiers of those that are gone. */
type Changes<Item> = {
	changed: Item[];
	removed: string[];
};

/** A list of the host with what changed in it. A new item goes last, and one that changed keeps its place. */
export function applyChanges<Item extends { identifier: string }>(
	list: ReadonlyMap<string, Item>,
	changes: Changes<Item>,
): ReadonlyMap<string, Item> {
	const next = new Map(list);

	for (const identifier of changes.removed) next.delete(identifier);

	for (const item of changes.changed) next.set(item.identifier, item);

	return next;
}
