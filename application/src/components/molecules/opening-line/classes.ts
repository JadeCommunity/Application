import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

export const openingLineClasses = tv({
	slots: {
		// Its first mark stands under the first letter of an answer, so the padding hangs outside of the column.
		base: "-mx-2 h-7 cursor-default flex-row items-center gap-2 px-2 pointer-coarse:h-auto pointer-coarse:min-h-7",
		// The room of an arrow, so that what stands before it is in one column.
		noArrow: "w-3.5 shrink-0",
		hint: "max-w-[480px]",
	},
	variants: {
		opens: {
			true: { base: [focusRing, "group hover:bg-muted/60 active:bg-muted corner-squircle rounded-lg"] },
		},
	},
});
