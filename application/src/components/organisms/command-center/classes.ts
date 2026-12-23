import { tv } from "tailwind-variants/lite";

export const commandCenterClasses = tv({
	slots: {
		// Its top stays while the list grows and shrinks, so that the search never moves. Its corners share their center with
		// those of the rows: their 8 points, the padding and the border.
		base: "bg-card border-border corner-squircle mx-auto mt-20 mb-6 w-[600px] shrink overflow-hidden rounded-[17px] border shadow-2xl",
		backdrop: "bg-black/10 dark:bg-black/30",
		list: "min-h-0 shrink",
		searchBar: "border-border h-12 flex-row items-center gap-3 border-b px-4",
		search: "text-foreground placeholder:text-tertiary h-full flex-1 text-sm",
		searchIcon: "text-tertiary",
		rows: "mb-2 max-h-[360px] shrink px-2 pt-2",
		group: "text-tertiary px-2 pt-2 pb-1 text-xs",
		// The fill alone has too little contrast with the card to show where the keyboard is.
		row: "focus:bg-muted focus:outline-primary corner-squircle h-9 cursor-default flex-row items-center rounded-lg px-2 focus:outline-1 focus:-outline-offset-1 disabled:opacity-50",
		empty: "text-muted-foreground px-4 pt-6 pb-10 text-center text-[13px]",
	},
});
