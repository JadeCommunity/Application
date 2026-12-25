import { tv } from "tailwind-variants/lite";

import { pickerItem, pickerPopup, pickerPopupEnding } from "../../picker-look";

export const draftRowClasses = tv({
	slots: {
		menu: [pickerPopup, "min-w-40 p-1"],
		menuEnding: pickerPopupEnding,
		menuItem: [pickerItem, "h-7"],
		menuIcon: "text-tertiary",
		menuText: "text-foreground text-[13px]",
	},
});
