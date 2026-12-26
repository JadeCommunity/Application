// oxlint-disable-next-line import/no-unassigned-import -- It stops the test before the application claims a host.
import "./own-state";
// oxlint-disable-next-line import/no-unassigned-import -- The entry opens the window as the import runs.
import "../../src/main";

import { host } from "nsh";
import { Application } from "nsh/desktop";

// The person quits from the menu of the application, which a test cannot open.
host.on("quit", () => Application.quit());
