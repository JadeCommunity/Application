import type { ChangeMarks, ChangesParameters, Comparison, HostConnection, OpenChanges } from "jade-client";
import type { Accessor } from "nsh";

/** What a plugin says about the changes of a session, or what was there before it answers again. */
export type ToldChanges = (comparison: Comparison) => OpenChanges;

/** Where the changes of the sessions come from: the host, or the samples. */
export type ChangesSource = {
	/** Calls `listener` with the plugins that give a view of changes now, and each time that one comes or goes. */
	onPlugins: (listener: (plugins: readonly string[]) => void) => void;

	/**
	 * Follows the changes that show, and nothing while there are none. The host asks the plugin only for what somebody
	 * follows. What came last stays for each comparison. It ends with the component that calls it.
	 */
	follow: (shown: Accessor<ChangesParameters | undefined>) => ToldChanges;

	/** Has the plugin look again. What it finds comes to who follows the changes, unless it is what is there. */
	refresh: HostConnection["refreshChanges"];

	/** Gets the change of one file as it is now. */
	readFile: HostConnection["readChangedFile"];
};

/** Before a host told anything. */
export const NOTHING_TOLD_YET: OpenChanges = { status: "loading" };

/** Whether marks have something to show for a session besides its lines. */
export function hasPlace({ branch, worktrees = 0 }: ChangeMarks): boolean {
	return branch !== undefined || worktrees > 0;
}
