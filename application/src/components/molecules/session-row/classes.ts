import { tv } from "tailwind-variants/lite";

export const sessionRowClasses = tv({
	slots: {
		paused: "shrink-0 self-center",
		pausedIcon: "text-attention",
		settling: "text-tertiary shrink-0",
		// The dot ends where the other marks do, and its ring goes past that.
		waitingRing: "-m-0.5 shrink-0 rounded-full",
		added: "text-positive pointer-coarse:text-footnote shrink-0 text-xs tabular-nums",
		removed: "text-negative pointer-coarse:text-footnote shrink-0 text-xs tabular-nums",
	},
	variants: {
		// The mint of the open row leaves the mark less than 3 to 1 in the light appearance (WCAG 1.4.11), so the mark has the
		// color of the sidebar around it there.
		selected: { true: { waitingRing: "bg-sidebar" } },
	},
});
