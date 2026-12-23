import { keymap } from "nsh";

/** How much of what shows a page key moves over. The rest stays in sight, so that the person finds the line again. */
export const PAGE = 0.9;

/**
 * Gives Page Up and Page Down to a screen wherever the focus is in its window, because Tab does not stop at what it
 * scrolls. `turnPage` moves one page down, or up with `-1`.
 */
export function bindPageKeys(turnPage: (direction: 1 | -1) => void) {
	keymap.bind({ pagedown: () => turnPage(1), pageup: () => turnPage(-1) }, { when: "always", repeat: true });
}
