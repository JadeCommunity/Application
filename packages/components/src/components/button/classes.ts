import { tv } from "tailwind-variants/lite";

import { outerFocusRing } from "../../focus-ring";
import { pressScale } from "../../press-scale";

export const buttonClasses = tv({
	slots: {
		base: [
			pressScale,
			// A label that is wider than its place goes on in another line.
			"group corner-squircle disabled:bg-foreground/6 min-h-7 max-w-full shrink-0 cursor-default flex-row items-center justify-center gap-1 rounded-lg px-3 py-1",
		],
		ring: [outerFocusRing, "corner-squircle pointer-events-none absolute inset-0 rounded-lg"],
		// On the first line of a label that has several.
		icon: "group-disabled:text-tertiary mt-0.75 shrink-0 self-start",
		label: "group-disabled:text-tertiary pointer-coarse:text-subheadline min-w-0 shrink text-[13px] font-medium",
	},
	variants: {
		variant: {
			// A veil, so that it stands out from a muted card as much as from the panel.
			secondary: {
				base: "bg-foreground/8 hover:bg-foreground/12 active:bg-foreground/18",
				icon: "text-muted-foreground",
				label: "text-foreground",
			},
			primary: {
				base: "bg-primary hover:bg-primary/90 active:bg-primary/80",
				icon: "text-primary-foreground",
				label: "text-primary-foreground",
			},
		},
		// An icon has space of its own around it.
		hasIcon: { true: { base: "pl-2.5" } },
		/** A finger needs 44 points. */
		touch: {
			true: {
				base: "corner-squircle min-h-11 rounded-xl",
				ring: "corner-squircle rounded-xl",
				// The button is higher than a line, so the first one is not where it starts.
				icon: "mt-0 self-center",
			},
		},
	},
	defaultVariants: { variant: "secondary" },
});
