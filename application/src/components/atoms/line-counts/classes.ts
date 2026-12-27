import { tv } from "tailwind-variants/lite";

export const lineCountsClasses = tv({
	slots: {
		added: "text-positive pointer-coarse:text-footnote shrink-0 text-xs tabular-nums",
		removed: "text-negative pointer-coarse:text-footnote shrink-0 text-xs tabular-nums",
	},
});
