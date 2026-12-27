import { commands, files, newProjects, requests, sessions } from "./sessions/fixtures";
import { createSamples } from "./sessions/samples";
import { openWindow } from "./window";

// The application with the same sessions each time and without a host, for the tests and `verify-application`.
await openWindow(createSamples(sessions, { commands, files, newProjects, requests, pickedImages: ["Screenshot.png"] }));
