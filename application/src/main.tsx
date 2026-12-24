import { appInfo } from "nsh";

import { openHost } from "./host/open";
import { createHostSessions } from "./sessions/host-source";
import { openWindow } from "./window";

// The application of a person, with the host of their computer and its real sessions. `samples.tsx` is the one for tests.
await openWindow(createHostSessions(await openHost()), { isDevelopment: appInfo().development });
