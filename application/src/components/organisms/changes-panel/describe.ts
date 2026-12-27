import type { ChangedFile, ChangedRepository, Comparison } from "jade-client";

import { t } from "nsh/i18n";

import { isOneOf } from "../../../host/known";
import { formatCount } from "../../../sessions/format";
import { countComments } from "../../describe-comment";

/** What a file is called, and the folder that it is in, which is none at the top of a repository. */
export function splitPath(path: string): { name: string; folder: string } {
	const end = path.lastIndexOf("/");

	return { name: path.slice(end + 1), folder: path.slice(0, Math.max(0, end)) };
}

const NAMED_CHANGES = ["added", "deleted", "renamed"] as const;

/** What happened to a file, in a word, when the numbers of its lines do not say it. */
export function noteOf({ change, binary }: ChangedFile): string | undefined {
	const notes = [
		...(isOneOf(NAMED_CHANGES, change) ? [t(`changes.file.${change}`)] : []),
		...(binary === true ? [t("changes.file.binaryNote")] : []),
	];

	return notes.length > 0 ? notes.join(", ") : undefined;
}

/** The lines of a change, for screen readers. */
export function describeLines({ added, removed }: { added: number; removed: number }): string {
	return t("sessionRow.changes", { added: formatCount(added), removed: formatCount(removed) });
}

/** All of the row of a file, for screen readers. */
export function describeFile(file: ChangedFile, comments = 0): string {
	const lines =
		file.binary === true ? undefined : describeLines({ added: file.linesAdded, removed: file.linesRemoved });

	const said = comments > 0 ? countComments(comments, "inFile") : undefined;

	return [file.path, noteOf(file), lines, said].filter((part) => part !== undefined).join(", ");
}

/** The branch of a folder, and that others work in it too when it is that of the project. */
export function describeFolder({ branch, isWorktree, others }: ChangedRepository): string {
	const name = branch ?? t("changes.noBranch");

	return isWorktree === true || !others ? name : t("changes.shared", { branch: name });
}

/** What the files are compared with, by the name of the main branch when all repositories have the same. */
export function describeComparison(comparison: Comparison, repositories: readonly ChangedRepository[]): string {
	if (comparison !== "mainBranch") return t("changes.comparison.uncommitted.title");

	const [branch, ...others] = new Set(repositories.map(({ comparedWith }) => comparedWith.replace(/^origin\//, "")));

	return branch === undefined || others.length > 0
		? t("changes.comparison.mainBranch.title")
		: t("changes.comparison.mainBranch.named", { branch });
}
