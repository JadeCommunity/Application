import type { settlingName } from "../sessions/session";
import type { Glyph } from "@jade/icons";

import { checkIcon, undo2Icon } from "@jade/icons";

/** What the button of a session row and the command of the open session draw. */
export const SETTLING_ICONS: Readonly<Record<ReturnType<typeof settlingName>, Glyph>> = {
	settle: checkIcon,
	settleAfterTurn: checkIcon,
	keep: undo2Icon,
	bringBack: undo2Icon,
};
