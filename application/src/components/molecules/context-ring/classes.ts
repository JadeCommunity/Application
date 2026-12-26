import { tv } from "tailwind-variants/lite";

import { pickerPopup, pickerPopupEnding } from "../../picker-look";

export const contextRingClasses = tv({
	slots: {
		button: "aria-expanded:bg-muted",
		popup: [pickerPopup, "w-[340px] p-3"],
		popupEnding: pickerPopupEnding,
	},
});

export const contextCardClasses = tv({
	slots: {
		base: "gap-2",
		line: "flex-row items-baseline justify-between gap-3",
		cost: "flex-row items-baseline justify-between gap-3",
		estimate: "text-tertiary pointer-coarse:text-footnote text-xs",
		title: "text-foreground pointer-coarse:text-body min-w-0 shrink text-[13px] font-medium",
		name: "text-muted-foreground pointer-coarse:text-subheadline min-w-0 shrink text-[13px]",
		amount: "text-muted-foreground pointer-coarse:text-subheadline shrink-0 text-[13px] tabular-nums",
	},
	variants: {
		/** The rows of the parts end in numbers too, so a line tells the cost from them. */
		hasParts: { true: { cost: "border-border mt-1 border-t pt-2.5" } },
	},
});
