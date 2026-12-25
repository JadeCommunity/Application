import { focusRing } from "@jade/components/focus-ring";
import { pressScale } from "@jade/components/press-scale";
import { tv } from "tailwind-variants/lite";

export const stopStartedClasses = tv({
	slots: {
		base: [
			focusRing,
			pressScale,
			"hover:bg-foreground/10 active:bg-foreground/15 corner-squircle h-6 w-6 shrink-0 cursor-default items-center justify-center rounded-lg focus-visible:-outline-offset-2",
		],
		square: "bg-foreground corner-squircle h-2 w-2 rounded-[2px]",
	},
});
