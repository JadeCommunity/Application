import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

export const settingsNavigationClasses = tv({
	slots: {
		// In a small window it narrows before the page does.
		base: "w-[300px] min-w-[200px] shrink px-2",
		pages: "flex-1",
		pagesContent: "gap-0.5 pt-2 pb-2",
		page: [
			focusRing,
			// The mint of the open session is also that of the open page.
			"group hover:bg-muted/50 selected:bg-primary/8 selected:hover:bg-primary/8 corner-squircle h-8 flex-row items-center gap-2 rounded-md px-2",
			// The pages are close to each other, so the ring goes inside.
			"focus-visible:-outline-offset-2",
		],
		pageIcon: "group-selected:text-foreground",
		pageTitle: "text-muted-foreground group-selected:text-foreground min-w-0 flex-1 truncate text-[13px]",
		empty: "text-tertiary px-2 text-[13px]",
	},
});
