import type { ChangedRepository, ChangeMarks } from "jade-client";

export type { ChangedContent, ChangedFile, ChangedRepository } from "jade-client";

/** What the plugin answers the host, which gives the marks and the repositories to the clients apart. */
export type ChangesAnswer = { marks?: ChangeMarks; repositories: ChangedRepository[] };
