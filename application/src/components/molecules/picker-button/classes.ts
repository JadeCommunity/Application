import { focusRing } from "@jade/components/focus-ring";
import { pressScale } from "@jade/components/press-scale";
import { tv } from "tailwind-variants/lite";

export const pickerButtonClasses = tv({
	slots: {
		// A fill of the text color works on the ground of the panel in both appearances.
		base: [
			focusRing,
			pressScale,
			"hover:bg-foreground/8 active:bg-foreground/14 aria-expanded:bg-foreground/8 corner-squircle h-7 min-w-0 cursor-default flex-row items-center gap-1.5 rounded-lg px-2",
		],
		chevron: "text-tertiary shrink-0",
	},
	variants: {
		// Beside a mark alone, the chevron only takes the room of the other controls.
		narrow: { true: { chevron: "@max-[340px]/composer:hidden" } },
	},
});
