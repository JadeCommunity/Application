// oxlint-disable-next-line import/no-unassigned-import -- The entry of the application mounts its window when it loads.
import "../../src/samples";

import { viewRegistry } from "../../src/views/registry";
import { files } from "./views";

viewRegistry.register(files);
