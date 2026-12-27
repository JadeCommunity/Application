import { listRowDetail } from "@jade/components/list-row";
import { tv } from "tailwind-variants/lite";

import { pickerPopup } from "../../picker-look";

export const suggestionsClasses = tv({
	slots: {
		base: pickerPopup,
		// height.ts repeats the padding and the height of a row.
		list: "min-h-0 shrink",
		listInside: "p-1",
		row: "group corner-squircle active:bg-foreground/20 cursor-default flex-row items-center gap-2 rounded-md px-2",
		icon: "text-tertiary shrink-0",
		texts: "min-w-0 flex-1",
		name: "text-foreground",
		hint: [listRowDetail, "min-w-0 truncate"],
		detail: listRowDetail,
		note: "text-muted-foreground shrink-0 text-xs",
		status: "text-muted-foreground",
		whole: "max-w-[480px]",
	},
	variants: {
		// The text of a phone has the sizes of iOS, and a row the height of a finger.
		isPhone: {
			true: {
				base: "corner-squircle rounded-[22px]",
				listInside: "p-1.5",
				row: "corner-squircle min-h-11 gap-3 rounded-2xl px-3 py-1",
				name: "text-body/5.5",
				hint: "text-[13px]/4.5",
				detail: "text-[13px]/4.5",
				note: "text-[13px]",
				status: "px-4 py-3 text-[15px]/5",
			},
			false: {
				row: "h-7",
				texts: "flex-row items-center gap-2",
				name: "max-w-[60%] shrink-0 text-[13px]/5",
				hint: "max-w-[30%] shrink-0 text-xs/5",
				detail: "min-w-0 flex-1 text-xs/5",
				status: "px-3 py-2 text-[13px]/5",
			},
		},
		isMarked: { true: { row: "bg-foreground/14", icon: "text-muted-foreground", detail: "text-muted-foreground" } },
	},
	defaultVariants: { isPhone: false, isMarked: false },
});
