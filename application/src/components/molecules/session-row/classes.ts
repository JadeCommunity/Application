import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

export const sessionRowClasses = tv({
	slots: {
		base: [
			focusRing,
			// The rows touch, so the ring goes inside. The corners share their center with those of the project's mark: its 4
			// points and the padding.
			"focus-visible:-outline-offset-2",
			// At 10 percent, the red of removed lines has too little contrast on it in the light appearance.
			"hover:bg-muted/50 selected:bg-primary/8 selected:hover:bg-primary/8 corner-squircle gap-1 rounded-xl px-2 py-2",
		],
		heading: "h-4 flex-row items-baseline gap-2",
		project: "text-muted-foreground flex-1 text-xs",
		waiting: "bg-attention h-2 w-2 shrink-0 self-center rounded-full",
		// With less motion a closed ring stands still, since an arc that stands still looks stuck.
		working:
			"border-muted-foreground/30 border-t-primary motion-reduce:border-primary h-3 w-3 shrink-0 animate-spin self-center rounded-full border-2 motion-reduce:animate-none",
		age: "text-tertiary shrink-0 text-xs tabular-nums",
		title: "text-foreground text-[13px]",
		details: "flex-row items-baseline gap-2",
		host: "text-tertiary flex-1 text-xs",
		added: "text-positive shrink-0 text-xs tabular-nums",
		removed: "text-negative shrink-0 text-xs tabular-nums",
		whole: "max-w-[320px]",
	},
});
