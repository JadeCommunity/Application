import { focusRing } from "@jade/components/focus-ring";
import { pointedRow } from "@jade/components/list-row";
import { tv } from "tailwind-variants/lite";

import { pickerCheck, pickerPopup, pickerPopupEnding } from "../../picker-look";

export const modelPickerClasses = tv({
	slots: {
		place: "min-w-0 shrink",
		name: "text-foreground min-w-0 shrink truncate text-[13px]",
		effort: "text-muted-foreground -ml-0.5 shrink-0 text-[13px] @max-[340px]/composer:hidden",
		popup: [pickerPopup, "w-[300px] p-1"],
		popupEnding: pickerPopupEnding,
		list: "min-h-0 shrink",
		models: "gap-1",
		heading: "h-7 flex-row items-center gap-2 px-2",
		agent: "text-tertiary text-xs",
		need: "px-2 pb-2",
		refresh: "mx-2 my-1 self-start",
		model: [
			focusRing,
			// The rows touch, so the ring goes inside.
			"focus-visible:-outline-offset-2",
			pointedRow,
			"group corner-squircle min-h-7 cursor-default flex-row items-center justify-between gap-3 rounded-md px-2 py-1 disabled:bg-transparent",
		],
		// A long name takes another line, because the end of it can be what tells it from the next one.
		title: "text-foreground group-disabled:text-tertiary min-w-0 shrink text-[13px]/5",
		check: pickerCheck,
		efforts: "border-border -mx-1 mt-1 shrink-0 gap-1.5 border-t px-3 pt-2.5 pb-2",
		levels: "bg-foreground/5 corner-squircle flex-row rounded-lg p-0.5",
		level: [
			focusRing,
			"group hover:bg-foreground/6 checked:bg-foreground/14 corner-squircle h-6 min-w-0 flex-1 cursor-default items-center justify-center rounded-md px-1",
		],
		levelName: "text-muted-foreground group-checked:text-foreground truncate text-xs group-checked:font-medium",
		without: "text-muted-foreground text-xs",
	},
});
