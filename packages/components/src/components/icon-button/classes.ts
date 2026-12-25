import { tv } from "tailwind-variants/lite";

import { focusRing } from "../../focus-ring";
import { pressScale } from "../../press-scale";

export const iconButtonClasses = tv({
	slots: {
		// A field shows the pointer of its text over all of itself, and a button in it does not.
		base: [focusRing, pressScale, "h-7 w-7 shrink-0 cursor-default items-center justify-center"],
		icon: "",
		// A label can name something of the person, such as a session with a long title.
		hint: "max-w-[360px]",
	},
	variants: {
		variant: {
			ghost: {
				// These stand at the edges of regions that clip, where NSH draws a ring inside. Here it is inside everywhere.
				base: "group hover:bg-muted active:bg-tertiary/25 corner-squircle rounded-lg focus-visible:-outline-offset-2 disabled:bg-transparent",
				icon: "group-disabled:text-tertiary/60",
			},
			primary: {
				base: "group bg-primary hover:bg-primary/90 active:bg-primary/80 disabled:bg-muted corner-squircle rounded-lg",
				icon: "text-primary-foreground group-disabled:text-tertiary",
			},
		},
	},
	defaultVariants: { variant: "ghost" },
});
