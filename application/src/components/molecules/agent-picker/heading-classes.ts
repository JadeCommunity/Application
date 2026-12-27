import { tv } from "tailwind-variants/lite";

export const groupHeadingClasses = tv({
	slots: {
		// What scrolls passes under it, so it has the ground of its list.
		base: "sticky top-0 z-10",
		heading: "group corner-squircle cursor-default flex-row items-center gap-2",
		label: "text-tertiary min-w-0 shrink truncate",
		count: "text-tertiary shrink-0 tabular-nums",
		need: "text-tertiary min-w-0 flex-1 truncate",
		chevron: "text-tertiary shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none",
	},
	variants: {
		touch: {
			// The form of the headings that fold in the list of the sessions, with 44 points for a finger.
			true: {
				base: "bg-background",
				heading: "active:bg-muted corner-squircle min-h-11 rounded-lg px-2",
				label: "text-footnote",
				count: "text-footnote",
				need: "text-footnote",
			},
			false: {
				base: "bg-card",
				heading: "active:bg-foreground/20 corner-squircle h-7 rounded-md px-2",
				label: "text-xs",
				count: "text-xs",
				need: "text-xs",
			},
		},
		isMarked: {
			true: {
				heading: "bg-foreground/14",
				label: "text-foreground",
				count: "text-muted-foreground",
				need: "text-muted-foreground",
			},
		},
		isOpen: { true: { chevron: "rotate-90" } },
		isFixed: { true: { heading: "active:bg-transparent" } },
	},
});
