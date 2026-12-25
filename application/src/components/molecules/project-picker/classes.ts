import { listRowDetail } from "@jade/components/list-row";
import { tv } from "tailwind-variants/lite";

import { pickerCheck, pickerItem, pickerPopup, pickerPopupEnding } from "../../picker-look";

export const projectPickerClasses = tv({
	slots: {
		// The view that NSH puts around the button. A long name gives way before that of the model, because the header says it
		// too. The mark and the chevron keep their room.
		place: "min-w-[50px] shrink-[5]",
		name: "text-foreground min-w-0 shrink truncate text-[13px] @max-[340px]/composer:hidden",
		// The line under the search goes from edge to edge, so the padding is that of the list alone.
		popup: [pickerPopup, "w-[320px]"],
		popupEnding: pickerPopupEnding,
		searchBar: "border-border h-9 flex-row items-center gap-2 border-b px-3",
		searchIcon: "text-tertiary",
		search: "text-foreground placeholder:text-muted-foreground h-full min-w-0 flex-1 text-[13px]",
		// height.ts repeats the padding and the heights of what is in the list.
		list: "p-1",
		status: "text-muted-foreground h-7 px-2 pt-1.5 text-[13px]/5",
		item: [...pickerItem, "min-h-8 py-1 disabled:opacity-50"],
		option: "min-w-0 flex-1 flex-row items-center gap-2",
		mark: "text-muted-foreground",
		texts: "min-w-0 flex-1",
		title: "text-foreground min-w-0 truncate text-[13px]/5",
		detail: [listRowDetail, "min-w-0 truncate text-xs/4"],
		check: pickerCheck,
	},
});
