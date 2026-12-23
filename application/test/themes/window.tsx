// oxlint-disable-next-line import/no-unassigned-import -- The entry of the application mounts its window when it loads.
import "../../src/samples";

import type { Theme } from "../../src/themes/theme";

import { host } from "nsh";

import { applyTheme } from "../../src/themes/apply";

// The test sends themes to the running window, in the place of a host.
host.on<Theme>("theme", applyTheme);
