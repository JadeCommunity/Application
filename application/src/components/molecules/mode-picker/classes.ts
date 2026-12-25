import { listRowDetail } from "@jade/components/list-row";
import { tv } from "tailwind-variants/lite";

import { pickerCheck, pickerItem, pickerPopup, pickerPopupEnding } from "../../picker-look";

export const modePickerClasses = tv({
	slots: {
		// In a narrow composer the icon stands for the name.
		icon: "@md/composer:hidden",
		name: "text-foreground shrink-0 text-[13px] @max-md/composer:hidden",
		popup: [pickerPopup, "w-[340px] p-1"],
		popupEnding: pickerPopupEnding,
		item: [...pickerItem, "py-1.5"],
		texts: "min-w-0 flex-1",
		title: "text-foreground text-[13px]/5",
		detail: [listRowDetail, "text-xs/4"],
		warning: "flex-row items-center gap-1.5 pt-0.5",
		warningIcon: "text-attention",
		warningText: "text-foreground text-xs/4",
		check: pickerCheck,
	},
	variants: {
		// The mark shows in every width, because the name of the mode may not say it.
		unrestricted: { true: { icon: "text-attention @md/composer:flex" } },
	},
});
