import type { ChangeMarks } from "jade-client";

import { t } from "nsh/i18n";

import { formatCount } from "../sessions/format";

/** Where a session works, in a few words: its branch, or how many worktrees it has. */
export function describePlace({ branch, worktrees = 0 }: ChangeMarks): string | undefined {
	if (branch !== undefined) return branch;

	return worktrees > 0 ? t("changes.worktrees", { count: formatCount(worktrees) }) : undefined;
}
