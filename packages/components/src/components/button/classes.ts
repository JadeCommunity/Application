import { tv } from "tailwind-variants/lite";

import { outerFocusRing } from "../../focus-ring";
import { pressScale } from "../../press-scale";

export const buttonClasses = tv({
	slots: {
		base: [
			pressScale,
			// A label that is wider than its place goes on in another line.
			"group corner-squircle disabled:bg-foreground/6 min-h-7 max-w-full shrink-0 cursor-default items-center justify-center rounded-lg px-3 py-1",
		],
		ring: [outerFocusRing, "corner-squircle pointer-events-none absolute inset-0 rounded-lg"],
		label: "group-disabled:text-tertiary text-[13px] font-medium",
	},
	variants: {
		variant: {
			// A veil, so that it stands out from a muted card as much as from the panel.
			secondary: {
				base: "bg-foreground/8 hover:bg-foreground/12 active:bg-foreground/18",
				label: "text-foreground",
			},
			primary: {
				base: "bg-primary hover:bg-primary/90 active:bg-primary/80",
				label: "text-primary-foreground",
			},
		},
	},
	defaultVariants: { variant: "secondary" },
});
