// The width the sidebar first opens at, and how far the person can drag it (D-0091).
export const SIDEBAR_WIDTH = 260;
export const SIDEBAR_MINIMUM_WIDTH = 220;
export const SIDEBAR_MAXIMUM_WIDTH = 400;

// The view panel opens as wide as the page of a large phone. A window of 1440 points then still shows a conversation in
// its full width beside it. It narrows to 320 points, where its row shows a whole tab of the longest name and the next
// one, and widens until the conversation is at its narrowest.
export const VIEW_PANEL_WIDTH = 440;
export const VIEW_PANEL_MINIMUM_WIDTH = 320;

/** The line of a handle, which the group keeps beside a side, even a closed one. */
export const HANDLE_WIDTH = 1;

// The narrowest conversation is that of the smallest window with the widest sidebar: 720 points less 400, and less the
// lines of both handles.
export const PANEL_MINIMUM_WIDTH = 318;

/**
 * The width that the panel keeps while the view panel beside it can still get narrower, unless the person drags the edge
 * past it. A new window, 1200 points wide, leaves the panel this much between both sides at their first widths, so only a
 * smaller one narrows the view panel.
 */
export const PANEL_KEPT_WIDTH = 1200 - SIDEBAR_WIDTH - HANDLE_WIDTH - HANDLE_WIDTH - VIEW_PANEL_WIDTH;

/** The narrowest window with room for both sides. */
export const BOTH_SIDES_WIDTH =
	SIDEBAR_MINIMUM_WIDTH + HANDLE_WIDTH + PANEL_MINIMUM_WIDTH + HANDLE_WIDTH + VIEW_PANEL_MINIMUM_WIDTH;
