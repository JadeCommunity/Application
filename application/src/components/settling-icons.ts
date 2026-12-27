import type { settlingName } from "../sessions/session";
import type { Glyph } from "@jade/icons";

import { checkIcon, undo2Icon } from "@jade/icons";

type SettlingName = ReturnType<typeof settlingName>;

/** What the button of a session row and the command of the open session draw. */
export const SETTLING_ICONS: Readonly<Record<SettlingName, Glyph>> = {
	settle: checkIcon,
	settleAfterTurn: checkIcon,
	keep: undo2Icon,
	bringBack: undo2Icon,
};

/** The same as symbols of Apple, for the menu of iOS. */
export const SETTLING_SYMBOLS: Readonly<Record<SettlingName, string>> = {
	settle: "checkmark",
	settleAfterTurn: "checkmark",
	keep: "arrow.uturn.backward",
	bringBack: "arrow.uturn.backward",
};
