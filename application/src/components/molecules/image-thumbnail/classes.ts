import { outerFocusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

import { pickerItem, pickerPopup, pickerPopupEnding } from "../../picker-look";

export const imageThumbnailClasses = tv({
	slots: {
		// The edge keeps an image apart that has the color of what is around it, and the fill shows until the image is there.
		base: "group bg-muted corner-squircle cursor-default items-center justify-center rounded-xl active:opacity-80",
		image: "corner-squircle rounded-xl",
		edge: [
			outerFocusRing,
			"border-foreground/12 corner-squircle pointer-events-none absolute inset-0 rounded-xl border",
		],
		failed: "text-tertiary",
		menu: [pickerPopup, "min-w-40 p-1"],
		menuEnding: pickerPopupEnding,
		menuItem: [pickerItem, "h-7"],
		menuIcon: "text-tertiary",
		menuText: "text-foreground text-[13px]",
	},
});
