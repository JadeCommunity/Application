import { tv } from "tailwind-variants/lite";

import { focusRing } from "../../focus-ring";
import { pressScale } from "../../press-scale";

export const buttonClasses = tv({
	slots: {
		base: [
			focusRing,
			pressScale,
			"group corner-squircle disabled:bg-muted h-7 shrink-0 cursor-default items-center justify-center rounded-lg px-3",
		],
		label: "group-disabled:text-tertiary text-[13px] font-medium",
	},
	variants: {
		variant: {
			secondary: {
				base: "bg-muted hover:bg-tertiary/20 active:bg-tertiary/30",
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
