import { newProjects } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

// A host that has no session, no project and no plugin.
await openWindow(createSamples([], { projects: [], plugins: { all: [], failed: [] }, newProjects }));
