import { tv } from "tailwind-variants/lite";

import { pickerItem, pickerPopup, pickerPopupEnding } from "../../picker-look";

export const sessionMenuClasses = tv({
	slots: {
		menu: [pickerPopup, "min-w-40 p-1"],
		menuEnding: pickerPopupEnding,
		separator: "bg-border mx-2 my-1 h-px",
		item: [pickerItem, "h-7"],
		icon: "text-tertiary",
		text: "text-foreground text-[13px]",
	},
	variants: {
		isDestructive: { true: { icon: "text-destructive", text: "text-destructive" } },
	},
});
