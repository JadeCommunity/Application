import { createSamples } from "../src/sessions/samples";
import { openWindow } from "../src/window";

// The application of a profile that has no session yet, so that none is open.
await openWindow(createSamples([]));
