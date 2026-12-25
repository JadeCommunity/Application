import { focusRing } from "@jade/components/focus-ring";
import { pressScale } from "@jade/components/press-scale";
import { tv } from "tailwind-variants/lite";

export const stopButtonClasses = tv({
	slots: {
		base: [
			focusRing,
			pressScale,
			"bg-foreground/8 hover:bg-foreground/12 active:bg-foreground/18 corner-squircle h-7 w-7 cursor-default items-center justify-center rounded-lg",
		],
		square: "bg-foreground corner-squircle h-2.5 w-2.5 rounded-[2.5px]",
	},
});
