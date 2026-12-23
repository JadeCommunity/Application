import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

export const sessionRowClasses = tv({
	slots: {
		base: [
			focusRing,
			// The rows touch, so the ring goes inside. The corners share their center with those of the project's mark: its 4
			// points and the padding.
			"focus-visible:-outline-offset-2",
			"hover:bg-muted/50 selected:bg-muted selected:hover:bg-muted corner-squircle gap-1 rounded-xl px-2 py-2",
		],
		heading: "h-4 flex-row items-center gap-2",
		project: "text-muted-foreground min-w-0 flex-1 truncate text-xs",
		waiting: "bg-attention h-2 w-2 shrink-0 rounded-full",
		working: "border-muted-foreground/30 border-t-primary h-3 w-3 shrink-0 animate-spin rounded-full border-2",
		age: "text-tertiary text-xs tabular-nums",
		title: "text-foreground truncate text-[13px]",
		details: "flex-row items-center gap-2",
		host: "text-tertiary min-w-0 flex-1 truncate text-xs",
		added: "text-positive text-xs tabular-nums",
		removed: "text-negative text-xs tabular-nums",
	},
});
