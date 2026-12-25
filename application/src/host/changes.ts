/** What `jade-client` brings of a list: the items that are new or different, and the identifiers of those that are gone. */
type Changes<Item> = {
	changed: Item[];
	removed: string[];
};

/** A list of the host with what changed in it. A new item goes last, and one that changed keeps its place. */
export function applyChanges<Item extends { identifier: string } | { plugin: string }>(
	list: ReadonlyMap<string, Item>,
	changes: Changes<Item>,
): ReadonlyMap<string, Item> {
	const next = new Map(list);

	for (const identifier of changes.removed) next.delete(identifier);

	// The settings of a plugin name it with `plugin`.
	for (const item of changes.changed) next.set("identifier" in item ? item.identifier : item.plugin, item);

	return next;
}
