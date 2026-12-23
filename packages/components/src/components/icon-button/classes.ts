import { tv } from "tailwind-variants/lite";

import { focusRing } from "../../focus-ring";

export const iconButtonClasses = tv({
	slots: {
		// A field shows the pointer of its text over all of itself, and a button in it does not.
		base: [focusRing, "h-7 w-7 shrink-0 cursor-default items-center justify-center"],
		icon: "",
	},
	variants: {
		variant: {
			ghost: { base: "hover:bg-muted active:bg-muted/70 corner-squircle rounded-md" },
			primary: {
				base: "group bg-primary active:bg-primary/85 disabled:bg-muted corner-squircle rounded-lg",
				icon: "text-primary-foreground group-disabled:text-tertiary",
			},
		},
	},
	defaultVariants: { variant: "ghost" },
});
