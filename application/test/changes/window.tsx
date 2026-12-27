import type { ChangedContent, ChangeMarks, Comparison, OpenChanges } from "jade-client";

import { host } from "nsh";

import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";
import { openStorage } from "../sessions/storage";
import { data, sessions } from "./samples";

type Told = Partial<Record<Comparison, Pick<OpenChanges, "repositories" | "problem">>>;

const samples = createSamples(sessions, { ...data, drafts: await openStorage() });

// A test plays what the plugin and the host say next.
host.on<{ session: string; told: Told }>("changes", ({ session, told }) => samples.setChanges(session, told));

host.on<{ session: string; marks?: ChangeMarks }>("marks", ({ session, marks }) => samples.setMarks(session, marks));

host.on<{ path: string; content: ChangedContent }>("file", ({ path, content }) =>
	samples.setChangedFile(path, content),
);

host.on<boolean>("plugin", samples.setChangesPlugin);
host.on<boolean>("held", samples.setHeld);
host.on<boolean>("away", (isAway) => samples.setFailure(isAway ? { reason: "hostAway" } : undefined));
host.on("endTurn", () => samples.endTurn("works"));
host.on<string>("removeElsewhere", samples.removeSession);

await openWindow(samples);
