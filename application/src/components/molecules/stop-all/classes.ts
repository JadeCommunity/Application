import { focusRing } from "@jade/components/focus-ring";
import { pressScale } from "@jade/components/press-scale";
import { tv } from "tailwind-variants/lite";

export const stopAllClasses = tv({
	slots: {
		// As high as the button that ends one turn, which stands at its right.
		base: [
			focusRing,
			pressScale,
			"bg-foreground/8 hover:bg-foreground/12 active:bg-foreground/18 corner-squircle h-7 cursor-default items-center justify-center rounded-lg px-2.5",
		],
		label: "text-foreground pointer-coarse:text-subheadline text-[13px] font-medium",
	},
});
