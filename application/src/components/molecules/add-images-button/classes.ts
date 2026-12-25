import { focusRing } from "@jade/components/focus-ring";
import { pressScale } from "@jade/components/press-scale";
import { tv } from "tailwind-variants/lite";

export const addImagesButtonClasses = tv({
	slots: {
		// A fill of the text color works on the ground of the panel in both appearances, as in the buttons beside it.
		base: [
			focusRing,
			pressScale,
			"hover:bg-foreground/8 active:bg-foreground/14 corner-squircle h-7 w-7 shrink-0 cursor-default items-center justify-center rounded-lg",
		],
	},
});
