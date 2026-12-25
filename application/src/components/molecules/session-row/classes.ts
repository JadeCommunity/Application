import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

import { rowCorners } from "../../row-look";

export const sessionRowClasses = tv({
	slots: {
		// The button stands beside the session, so what the pointer does to either shows on the whole row.
		base: "group",
		session: [
			focusRing,
			rowCorners,
			// The rows touch, so the ring goes inside.
			"focus-visible:-outline-offset-2",
			// At 10 percent, the red of removed lines has too little contrast on it in the light appearance, so a press on the
			// open row takes the gray of the others.
			"group-hover:bg-muted/50 active:bg-muted selected:bg-primary/8 selected:group-hover:bg-primary/8 selected:active:bg-muted gap-1 px-2 py-2",
		],
		heading: "h-4 flex-row items-baseline gap-2",
		project: "text-muted-foreground flex-1 text-xs",
		// Gray, because the mint is what is alive and the amber is what waits for the person.
		draft: "text-tertiary shrink-0 self-center",
		paused: "shrink-0 self-center",
		pausedIcon: "text-attention",
		marks: "shrink-0 flex-row items-center gap-1.5 self-center",
		settling: "text-tertiary shrink-0",
		waiting: "bg-attention h-2 w-2 rounded-full",
		waitingRing: "-m-0.5 shrink-0 rounded-full p-0.5",
		// With less motion a closed ring stands still, since an arc that stands still looks stuck.
		working:
			"border-muted-foreground/30 border-t-primary motion-reduce:border-primary h-3 w-3 shrink-0 animate-spin rounded-full border-2 motion-reduce:animate-none",
		age: "text-tertiary shrink-0 text-xs tabular-nums",
		// The button stands over the end of the first line, with the 4 points around it that make its corners share their
		// center with those of the row.
		button: [
			focusRing,
			"focus-visible:-outline-offset-2",
			"hover:bg-foreground/10 active:bg-foreground/15 corner-squircle absolute top-1 right-1 h-6 w-6 cursor-default items-center justify-center rounded-lg",
		],
		// At the start of the last line, which leaves it room.
		fold: [
			focusRing,
			"focus-visible:-outline-offset-2",
			"group hover:bg-foreground/10 active:bg-foreground/15 corner-squircle absolute bottom-1 left-1 h-6 w-6 cursor-default items-center justify-center rounded-lg",
		],
		title: "text-foreground text-[13px]",
		details: "flex-row items-baseline gap-2",
		host: "text-tertiary flex-1 text-xs",
		added: "text-positive shrink-0 text-xs tabular-nums",
		removed: "text-negative shrink-0 text-xs tabular-nums",
		whole: "max-w-[320px]",
	},
	variants: {
		// The mint of the open row leaves the mark less than 3 to 1 in the light appearance (WCAG 1.4.11), so the mark has the
		// color of the sidebar around it there.
		selected: { true: { waitingRing: "bg-sidebar" } },
		withoutProject: { true: { project: "text-tertiary" } },
		folds: { true: { details: "pl-[22px]" } },
		showsButton: { true: { age: "opacity-0", marks: "opacity-0" } },
		// The session went to another group, and what is left tells that.
		left: { true: { project: "text-tertiary", title: "text-tertiary", age: "mr-6 opacity-100" } },
	},
});
