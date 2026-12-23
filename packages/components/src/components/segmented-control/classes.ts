import { tv } from "tailwind-variants/lite";

import { focusRing } from "../../focus-ring";
import { pressScale } from "../../press-scale";

export const segmentedControlClasses = tv({
	slots: {
		// The corners share their center with those of a segment: its 6 points, the padding and the border.
		base: "border-border corner-squircle flex-row rounded-lg border p-px",
		segment: [
			focusRing,
			pressScale,
			// The fill has the contrast of a text with the surface around it, so the checked one stands out without its color.
			"group checked:bg-foreground corner-squircle flex-row items-center justify-center gap-1.5 rounded-md",
		],
		icon: "text-tertiary group-checked:text-background",
		label:
			"text-muted-foreground group-hover:text-foreground group-checked:text-background group-checked:group-hover:text-background",
	},
	variants: {
		// A finger needs 44 points, and on a phone the segments share the width.
		touch: {
			true: { segment: "h-11 flex-1 px-2", label: "text-base" },
			false: { segment: "h-6 px-2", label: "text-[13px]" },
		},
	},
});
