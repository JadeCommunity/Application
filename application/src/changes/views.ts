import type { ChangeMarks, ViewsChanges } from "jade-client";

/** What a host told of the views so far. */
export type ToldViews = {
	/** The plugins that give a view of changes, in the order of the host. */
	plugins: readonly string[];

	/** What each plugin marks on a session, by `keyOf`. */
	marks: ReadonlyMap<string, ChangeMarks>;
};

export const NO_VIEWS: ToldViews = { plugins: [], marks: new Map() };

const keyOf = (plugin: string, session: string) => `${plugin}/${session}`;

export function applyViewsChanges(told: ToldViews, changes: ViewsChanges): ToldViews {
	const marks = new Map(told.marks);

	for (const { plugin, session, marks: next } of changes.marks) {
		marks.delete(keyOf(plugin, session));

		if (next) marks.set(keyOf(plugin, session), next);
	}

	// A kind that this version does not know has no screen here.
	const plugins = changes.views?.filter(({ kind }) => kind === "changes").map(({ plugin }) => plugin);

	return { plugins: plugins ?? told.plugins, marks };
}

/** The marks of a session, of the first plugin that has some. */
export function marksOf({ plugins, marks }: ToldViews, session: string): ChangeMarks | undefined {
	for (const plugin of plugins) {
		const found = marks.get(keyOf(plugin, session));

		if (found) return found;
	}

	return undefined;
}
