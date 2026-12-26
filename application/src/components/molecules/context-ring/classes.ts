import { tv } from "tailwind-variants/lite";

import { pickerPopup, pickerPopupEnding } from "../../picker-look";

export const contextRingClasses = tv({
	slots: {
		button: "aria-expanded:bg-muted",
		popup: [pickerPopup, "w-[340px] p-3"],
		popupEnding: pickerPopupEnding,
		sheet: "bg-background flex-1",
		sheetContent:
			"pt-8 pr-[calc(env(safe-area-inset-right)+16px)] pb-[calc(env(safe-area-inset-bottom)+16px)] pl-[calc(env(safe-area-inset-left)+16px)]",
	},
});

export const contextCardClasses = tv({
	slots: {
		base: "gap-2",
		line: "flex-row items-baseline justify-between gap-3",
		cost: "flex-row items-baseline justify-between gap-3",
		estimate: "text-tertiary text-xs",
		title: "text-foreground min-w-0 shrink text-[13px] font-medium",
		name: "text-muted-foreground min-w-0 shrink text-[13px]",
		amount: "text-muted-foreground shrink-0 text-[13px] tabular-nums",
	},
	variants: {
		/** The rows of the parts end in numbers too, so a line tells the cost from them. */
		hasParts: { true: { cost: "border-border mt-1 border-t pt-2.5" } },
	},
});
