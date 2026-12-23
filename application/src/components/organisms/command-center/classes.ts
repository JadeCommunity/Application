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
		rows: "mb-2 max-h-[360px] shrink px-2 pt-2",
		group: "text-tertiary px-2 pt-2 pb-1 text-xs",
		// The fill says what Return chooses. That of a hovered session row is half as strong, and hard to see on the card.
		// The border is always there and only takes a color, so nothing moves.
		row: [
			rowCorners,
			"focus:bg-muted h-9 cursor-default flex-row items-center border border-transparent disabled:opacity-50",
		],
		// As large as the row, so that the pointer is never on the row alone.
		rowContent: "h-full flex-1 flex-row items-center px-[7px]",
		empty: "text-muted-foreground px-4 pt-6 pb-10 text-center text-[13px]",
	},
	variants: {
		movedByKeys: { true: { row: "focus:border-primary" } },
	},
});
