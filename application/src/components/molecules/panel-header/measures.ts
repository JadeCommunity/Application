/**
 * From the outer edge of a panel to the bottom of the line under its header. The rest of the row follows it: the buttons
 * of the window, the title bars beside the panel and the header itself.
 */
export const PANEL_HEADER_HEIGHT = 44;

/** The border of a panel, and the line under its header. */
export const PANEL_BORDER = 1;

/** The room between a panel and the top of its window or modal, which is `py-2` in their classes. */
const PANEL_FRAME = 8;

/** The size of the window's buttons on macOS 26 and later (D-0109). */
const WINDOW_BUTTON_SIZE = 14;

/** The middle of the header, from the top of the window. */
export const PANEL_HEADER_MIDDLE = PANEL_FRAME + PANEL_HEADER_HEIGHT / 2;

/** The height of a title bar beside a panel, at the top of the window, whose middle is that of the header. */
export const SIDE_TITLE_BAR_HEIGHT = 2 * PANEL_HEADER_MIDDLE;

/** The top left corner of the close button, in every window with such a header, for its `titleBar.controlsOffset`. */
export const WINDOW_BUTTONS_OFFSET = { x: 16, y: PANEL_HEADER_MIDDLE - WINDOW_BUTTON_SIZE / 2 };
