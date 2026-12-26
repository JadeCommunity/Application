import { context } from "nsh";

/** A file that differs from what the panel compares with. */
export type ChangedFile = {
	path: string;
	status: "added" | "modified" | "deleted";
	added: number;
	removed: number;

	/** The texts before and after, which a host brings once the file opens. */
	oldText?: string;
	newText?: string;
};

/** A folder of git in which a session works: a repository, or a worktree of one. */
export type ChangedFolder = {
	identifier: string;
	repository: string;
	branch: string;

	/** The session has the folder to itself, so everything in it is of the session. */
	isOwn: boolean;

	/** What the session changed. In a folder of several sessions, the files that its agent said that it edits. */
	files: readonly ChangedFile[];

	/** What else changed in a folder of several sessions. Nobody can say who did it. */
	others: readonly ChangedFile[];
};

/** What the person wrote about a line, for the agent. */
export type LineComment = {
	identifier: string;
	folder: string;
	path: string;
	side: "old" | "new";

	/** From 0. */
	line: number;
	text: string;
};

/** Where a new session works. */
export type Place = {
	/** The identifier of a worktree that exists, or one of these two. */
	picked: "folder" | "new" | (string & {});

	/** The repositories that get a worktree, in a project that has several. */
	repositories: readonly string[];
};

/** What a project offers as places. */
export type ProjectPlaces = {
	/** The branch of its folder, unless it holds several repositories. */
	branch?: string;
	sessionsInFolder: number;

	/** The command that makes a worktree, by its name. */
	command: string;

	worktrees: readonly { identifier: string; name: string; session?: string }[];

	/** The repositories in a folder that is none itself. */
	repositories: readonly string[];
};

/** What the plugin of git would give the screens. */
export type GitTools = {
	foldersOf: (session: string) => readonly ChangedFolder[];

	commentsOf: (session: string) => readonly LineComment[];
	comment: (session: string, comment: Omit<LineComment, "identifier">) => void;
	removeComments: (session: string, of?: (comment: LineComment) => boolean) => void;

	placesOf: (project: string | undefined) => ProjectPlaces | undefined;
	place: () => Place;
	pickPlace: (place: Place) => void;

	/** Opens the changes of a session beside it. */
	open: (session: string) => void;
};

/** Without the plugin nothing of git shows. */
export const GitToolsContext = context<GitTools | undefined>(undefined);

export function countChanges(files: readonly ChangedFile[]): { added: number; removed: number } {
	return {
		added: files.reduce((sum, file) => sum + file.added, 0),
		removed: files.reduce((sum, file) => sum + file.removed, 0),
	};
}
