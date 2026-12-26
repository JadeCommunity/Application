import type { HeaderItem } from "nsh";

import { platform } from "nsh";

/** Whether the buttons of a header are those of the system. Elsewhere NSH takes only views of ours for them. */
export const HAS_SYSTEM_BUTTONS = platform.os === "ios";

/** The button that closes a sheet, at the end of its header. */
export function closeItem(label: string, onPress: () => void): HeaderItem {
	return { key: "close", systemItem: "close", label, onPress };
}
