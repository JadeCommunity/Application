import { tv } from "tailwind-variants/lite";

import { rowCorners } from "../../row-look";

export const commandCenterClasses = tv({
	slots: {
		// Its top stays while the list grows and shrinks, so that the search never moves. Its corners share their center with
		// those of the rows: their 12 points, the padding and the border.
		base: "bg-card border-border corner-squircle mx-auto mt-20 mb-6 w-[600px] shrink overflow-hidden rounded-[21px] border shadow-2xl",
		backdrop: "bg-black/10 dark:bg-black/30",
		list: "min-h-0 shrink",
		searchBar: "border-border h-12 flex-row items-center gap-3 border-b px-4",
		search: "text-foreground placeholder:text-tertiary h-full flex-1 text-sm",
		searchIcon: "text-tertiary",
		// The space under the rows is outside of what scrolls, because NSH scrolls to a row without the padding after it.
		// height.ts repeats this space, the padding and the heights of a heading and of a row.
		rows: "mb-2 shrink px-2 pt-2",
		group: "text-tertiary px-2 pt-2 pb-1 text-xs",
		// The fill alone says what Return chooses, for the pointer and for the keys. That of a hovered session row is half as
		// strong, and hard to see on the card.
		row: [rowCorners, "focus:bg-muted h-9 cursor-default flex-row items-center px-2 disabled:opacity-50"],
		empty: "text-muted-foreground px-4 pt-6 pb-10 text-center text-[13px]",
	},
});
