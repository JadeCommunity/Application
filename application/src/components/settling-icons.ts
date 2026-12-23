import type { Settling } from "../sessions/session";
import type { Glyph } from "@jade/icons";

import { checkIcon, undo2Icon } from "@jade/icons";

/** What the button of a session row and the command of the open session draw. */
export const SETTLING_ICONS: Readonly<Record<Settling, Glyph>> = { settle: checkIcon, bringBack: undo2Icon };
