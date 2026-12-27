import { focusRing } from "@jade/components/focus-ring";
import { listRowDetail } from "@jade/components/list-row";
import { tv } from "tailwind-variants/lite";

import { pickerCheck, pickerItem, pickerPopup, pickerPopupEnding } from "../../picker-look";

export const changesPanelClasses = tv({
	slots: {
		base: "flex-1",
		bar: "h-10 shrink-0 flex-row items-center gap-2 pr-3 pl-1.5",
		comparison: "text-foreground min-w-0 shrink truncate text-[13px]",
		popup: [pickerPopup, "w-[300px] p-1"],
		popupEnding: pickerPopupEnding,
		item: [...pickerItem, "py-1.5"],
		texts: "min-w-0 flex-1",
		title: "text-foreground text-[13px]/5",
		detail: [listRowDetail, "text-xs/4"],
		check: pickerCheck,
		space: "min-w-0 flex-1",
		count: "text-tertiary pointer-coarse:text-footnote shrink-0 text-xs tabular-nums",
		problem: "shrink-0 flex-row items-start gap-2 px-4 pt-1 pb-3",
		problemIcon: "text-attention mt-0.5 shrink-0",
		problemText: "text-foreground pointer-coarse:text-subheadline min-w-0 flex-1 text-[13px]/5",
		list: "flex-1",
		listContent: "min-h-full gap-5 px-3 pt-1 pb-4",
		// The comments on files that the list does not have.
		lost: "gap-2",
		heading: "flex-row items-center gap-1.5 px-1 pb-2",
		repository: "text-foreground pointer-coarse:text-footnote shrink-0 text-xs font-medium",
		branchIcon: "text-tertiary ml-1 shrink-0",
		branch: "text-tertiary pointer-coarse:text-footnote min-w-0 flex-1 text-xs",
		files: "gap-0.5",
		// The line over the other changes, and the one under a list that goes on.
		line: [
			focusRing,
			"group hover:bg-foreground/6 active:bg-foreground/10 corner-squircle mt-1 h-7 cursor-default flex-row items-center gap-2 rounded-lg px-1",
		],
		lineText: "text-tertiary pointer-coarse:text-footnote text-xs",
		lineCount: "text-tertiary pointer-coarse:text-footnote flex-1 text-xs tabular-nums",
		left: "text-tertiary pointer-coarse:text-footnote px-1 pt-2 text-xs",
		// On a phone the page goes on under the header, whose room is an inset of the list.
		page: "gap-6 pt-2 pr-[calc(env(safe-area-inset-right)+16px)] pb-[calc(env(safe-area-inset-bottom)+16px)] pl-[calc(env(safe-area-inset-left)+16px)]",
		header: "absolute inset-x-0 top-0 pt-[env(safe-area-inset-top)]",
		// The footer of the first group of a phone, as in the settings of iOS.
		total: "flex-row flex-wrap items-center gap-2 px-4 pt-2",
		totalText: "text-muted-foreground text-footnote",
		end: "shrink-0 flex-row items-center gap-2",
		arrow: "text-tertiary shrink-0",
	},
	variants: {
		/** A finger needs 44 points. */
		touch: { true: { line: "h-auto min-h-11", heading: "px-4", problem: "py-0" } },
	},
});

export const changedFileClasses = tv({
	slots: {
		// A part of a segmented list, whose corners follow from its place (D-0144).
		base: "bg-foreground/7 corner-squircle overflow-hidden rounded-sm first:rounded-t-2xl last:rounded-b-2xl",
		row: [
			focusRing,
			"corner-squircle focus-visible:rounded-2xl focus-visible:-outline-offset-2",
			"group hover:bg-foreground/4 active:bg-foreground/8 h-8 cursor-default flex-row items-center gap-2 px-3",
		],
		name: "text-foreground max-w-[60%] shrink-0 text-[13px]",
		folder: "text-tertiary min-w-0 flex-1 text-xs",
		space: "flex-1",
		note: "text-tertiary shrink-0 text-xs",
		whole: "max-w-[420px]",
	},
	variants: {
		/** Nobody said that the session changed it. */
		isOther: { true: { name: "text-muted-foreground" } },
	},
});
