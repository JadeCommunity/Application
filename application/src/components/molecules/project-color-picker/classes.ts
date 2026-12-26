import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

export const projectColorPickerClasses = tv({
	slots: {
		base: "flex-row",
		// The edge of the picked one stands apart from the mark in it, so that no color hides it. The pointer changes the
		// edge too, because a fill would leave some colors less than 3 to 1.
		color: [
			focusRing,
			"hover:border-foreground/30 active:border-foreground/50 checked:border-primary checked:hover:border-primary checked:active:border-primary corner-squircle items-center justify-center rounded-lg border-2 border-transparent",
		],
	},
	variants: {
		// The one that nobody chose stands apart from the set.
		automatic: { true: {} },
		// Nine of them share the width of a phone, so that none stands alone in a second row.
		touch: { true: { color: "h-9 flex-1" }, false: { base: "flex-wrap gap-0.5", color: "h-7 w-7" } },
	},
	compoundVariants: [{ automatic: true, touch: false, class: { color: "mr-2" } }],
});
