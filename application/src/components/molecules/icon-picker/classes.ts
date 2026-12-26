import { focusRing } from "@jade/components/focus-ring";
import { pressScale } from "@jade/components/press-scale";
import { tv } from "tailwind-variants/lite";

import { pickerPopup, pickerPopupEnding } from "../../picker-look";

export const iconPickerClasses = tv({
	slots: {
		// The look of the button of a `Select`, which stands in the rows beside it.
		trigger: [
			focusRing,
			pressScale,
			"border-border bg-card hover:bg-tertiary/10 active:bg-tertiary/25 corner-squircle h-7 w-60 cursor-default flex-row items-center gap-2 rounded-lg border px-3",
		],
		page: "mx-auto w-full max-w-[318px] flex-1",
		name: "text-foreground min-w-0 flex-1 truncate text-[13px]",
		chevron: "text-tertiary",
		popup: pickerPopup,
		popupEnding: pickerPopupEnding,
		search: "m-1.5",
		list: "border-border border-t",
		listContent: "p-1",
		cell: "active:bg-foreground/20 corner-squircle cursor-default items-center justify-center rounded-md",
		glyph: "text-foreground",
		empty: "text-muted-foreground px-3 py-2 text-[13px]/5",
		footer: "border-border h-8 flex-row items-center border-t px-3",
		footerName: "text-muted-foreground min-w-0 flex-1 truncate text-xs",
	},
	variants: {
		// The fill of the marked row of every other list. The chosen icon has the edge of a picked card.
		marked: { true: { cell: "bg-foreground/14" } },
		chosen: { true: { cell: "border-primary border-2" } },
		touch: { true: { trigger: "h-11 w-full", name: "text-base" } },
	},
});
