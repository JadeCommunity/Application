import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

export const foldingGroupClasses = tv({
	slots: {
		// With the height of the heading, the label stands where that of a group that does not fold would.
		base: "pt-5",
		heading: "pb-1",
		trigger: [
			focusRing,
			"focus-visible:-outline-offset-2",
			"group hover:bg-muted/50 active:bg-muted corner-squircle h-6 cursor-default flex-row items-center gap-2 rounded-lg px-2",
		],
		fixed: "h-6 flex-row items-center gap-2 px-2",
		label: "text-tertiary pointer-coarse:text-footnote text-xs",
		count: "text-tertiary pointer-coarse:text-footnote flex-1 text-xs tabular-nums",
		chevron:
			"text-tertiary transition-transform duration-200 ease-out group-aria-expanded:rotate-90 motion-reduce:transition-none",
	},
	variants: {
		/** A finger needs 44 points. The label stays where it is. */
		touch: { true: { base: "pt-2.5", heading: "pb-0", trigger: "h-auto min-h-11", fixed: "h-auto min-h-11" } },
		// As the row of the open session, which is in the group and out of sight.
		holdsOpen: { true: { trigger: "bg-primary/8 hover:bg-primary/8" } },
	},
});
