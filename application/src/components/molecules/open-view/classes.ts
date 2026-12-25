import { listRow } from "@jade/components/list-row";
import { tv } from "tailwind-variants/lite";

export const openViewClasses = tv({
	slots: {
		// Its corners share their center with those of the items: their 6 points, the padding and the border.
		popup:
			"border-border bg-card corner-squircle max-w-72 min-w-40 rounded-[11px] border p-1 shadow-md transition-opacity duration-150 ease-out",
		popupStarting: "opacity-0",
		// better-motion: an exit runs shorter than its enter.
		popupEnding: "opacity-0 duration-100",
		item: [listRow, "corner-squircle h-7 gap-2 rounded-md px-2"],
		title: "text-foreground min-w-0 shrink truncate text-[13px]",
	},
});
