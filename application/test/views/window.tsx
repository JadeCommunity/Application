// oxlint-disable-next-line import/no-unassigned-import -- The entry of the application mounts its window when it loads.
import "../../src/samples";

import { viewRegistry } from "../../src/views/registry";
import { devices, files, runBrowser } from "./views";

// The test registers three views, in the place of the plugins.
viewRegistry.register(files);
runBrowser();
viewRegistry.register(devices);
