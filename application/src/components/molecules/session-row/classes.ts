import { tv } from "tailwind-variants/lite";

export const sessionRowClasses = tv({
	slots: {
		paused: "shrink-0 self-center",
		pausedIcon: "text-attention",
		settling: "text-tertiary shrink-0",
		waiting: "bg-attention h-2 w-2 rounded-full",
		waitingRing: "-m-0.5 shrink-0 rounded-full p-0.5",
		// With less motion a closed ring stands still, since an arc that stands still looks stuck.
		working:
			"border-muted-foreground/30 border-t-primary motion-reduce:border-primary h-3 w-3 shrink-0 animate-spin rounded-full border-2 motion-reduce:animate-none",
		added: "text-positive shrink-0 text-xs tabular-nums",
		removed: "text-negative shrink-0 text-xs tabular-nums",
	},
	variants: {
		// The mint of the open row leaves the mark less than 3 to 1 in the light appearance (WCAG 1.4.11), so the mark has the
		// color of the sidebar around it there.
		selected: { true: { waitingRing: "bg-sidebar" } },
	},
});
