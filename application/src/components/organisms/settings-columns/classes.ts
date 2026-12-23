import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

export const settingsColumnsClasses = tv({
	slots: {
		base: "flex-1 flex-row",
		navigation: "w-[200px] px-2",
		// The middle of the title is on the line of the page's title: the panel's padding, its border and its first row.
		title: "text-foreground mt-[9px] h-[35px] px-2 text-[13px]/[35px] font-medium",
		pages: "flex-1",
		pagesContent: "gap-0.5 pt-1 pb-2",
		page: [
			focusRing,
			"group hover:bg-muted/50 selected:bg-muted selected:hover:bg-muted corner-squircle h-8 flex-row items-center gap-2 rounded-md px-2",
			// The pages are close to each other, so the ring goes inside.
			"focus-visible:-outline-offset-2",
		],
		pageIcon: "group-selected:text-foreground",
		pageTitle: "text-muted-foreground group-selected:text-foreground min-w-0 flex-1 truncate text-[13px]",
		panelRegion: "min-w-0 flex-1 py-2 pr-2",
		panel: "border-border bg-background corner-squircle min-w-0 flex-1 overflow-hidden rounded-xl border",
		header: "border-border h-[35px] flex-row items-center border-b pr-1 pl-4",
		path: "min-w-0 flex-1",
		// The button almost fills the row, so its ring goes inside.
		close: "focus-visible:-outline-offset-2",
		content: "flex-1",
		// The rows are at most 720 points wide, so that a control stays near its title in a large window.
		contentInside: "mx-auto w-full max-w-[752px] p-4",
	},
});
