import { tv } from "tailwind-variants/lite";

import { focusRing } from "../../focus-ring";

export const segmentedControlClasses = tv({
	slots: {
		// The corners share their center with those of a segment: its 6 points, the padding and the border.
		base: "border-border corner-squircle flex-row rounded-lg border p-px",
		segment: [
			focusRing,
			// The fill is close to the surface around it, so the line is what tells the checked one apart for everyone.
			"group checked:border-primary checked:bg-muted corner-squircle flex-row items-center justify-center gap-1.5 rounded-md border border-transparent",
		],
		icon: "text-tertiary group-checked:text-foreground",
		label: "text-muted-foreground group-hover:text-foreground group-checked:text-foreground",
	},
	variants: {
		// A finger needs 44 points, and on a phone the segments share the width.
		touch: {
			true: { segment: "h-11 flex-1 px-2", label: "text-base" },
			false: { segment: "h-6 px-2", label: "text-[13px]" },
		},
	},
});
