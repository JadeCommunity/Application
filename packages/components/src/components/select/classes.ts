import { tv } from "tailwind-variants/lite";

import { focusRing } from "../../focus-ring";
import { pressScale } from "../../press-scale";

export const selectClasses = tv({
	slots: {
		base: "",
		trigger: [
			focusRing,
			pressScale,
			// The list is as wide as the button, so the button has room for the longest option and not only for the chosen one.
			// NSH lays the chosen option over the button. The 12 points are the padding of the list and of an option, so that
			// the title stays where it is.
			"border-border hover:bg-muted active:bg-tertiary/25 corner-squircle h-7 w-48 flex-row items-center justify-between gap-2 rounded-lg border px-3",
			// The open list covers the button and not all of its ring.
			"aria-expanded:outline-none",
		],
		triggerIcon: "text-tertiary",
		// The corners share their center with those of an item: its 6 points, the padding and the border.
		popup:
			"border-border bg-card corner-squircle rounded-[11px] border p-1 shadow-md transition-opacity duration-150 ease-out",
		starting: "opacity-0",
		// better-motion: an exit runs shorter than its enter.
		ending: "opacity-0 duration-100",
		item: "group focus:bg-muted corner-squircle h-7 rounded-md px-2",
		itemContent: "h-full flex-row items-center justify-between gap-3",
		title: "text-foreground min-w-0 shrink truncate text-[13px]",
		itemIcon: "text-primary group-selected:opacity-100 opacity-0",
	},
});

export const selectListClasses = tv({
	slots: {
		base: "border-border corner-squircle overflow-hidden rounded-xl border",
		option: [
			focusRing,
			// The options touch, so the ring goes inside.
			"focus-visible:-outline-offset-2",
			"group active:bg-muted border-border min-h-11 flex-row items-center justify-between gap-3 border-b px-3 py-2 last:border-b-0",
		],
		title: "text-foreground min-w-0 flex-1 text-base",
		icon: "text-primary opacity-0 group-checked:opacity-100",
	},
});
