// The look of a row in every list that opens over the page, as classes for a `tv` (D-0154).

/**
 * The row that Return chooses, which the keys and the pointer move: a fill and never an edge. The fill has 1.33 to 1
 * against `card` in Jade Light and 1.47 in Jade Dark. A stronger one leaves the second text of a row under 4.5 to 1.
 */
export const listRow =
	"group focus:bg-foreground/14 active:bg-foreground/20 cursor-default flex-row items-center outline-none disabled:bg-transparent";

/** The same fill for a row that only the pointer moves, because the keyboard has the focus ring there. */
export const pointedRow = "hover:bg-foreground/14 active:bg-foreground/20";

/** The second text of a row, which takes the stronger gray on the fill. */
export const listRowDetail = "text-tertiary group-focus:text-muted-foreground";
