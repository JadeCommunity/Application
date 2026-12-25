import { listRow } from "@jade/components/list-row";

// What the lists that open from the row under the composer share, as classes.

/**
 * The surface of a list. Its corners share their center with those of an item: the 6 points of that, the padding and the
 * border. People open these many times a day, so they come at once and only fade as they go (better-motion).
 */
export const pickerPopup =
	"border-border bg-card corner-squircle overflow-hidden rounded-[11px] border shadow-md transition-opacity duration-100 ease-out";
export const pickerPopupEnding = "opacity-0";

/** An item that says more than its name, in two lines. */
export const pickerItem = [listRow, "corner-squircle gap-2 rounded-md px-2"];

/** Marks the item that is picked. */
export const pickerCheck = "text-primary shrink-0 opacity-0 group-checked:opacity-100";
