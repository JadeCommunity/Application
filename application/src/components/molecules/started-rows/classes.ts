import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

export const startedRowsClasses = tv({
	slots: {
		// The rail stands under the arrow of the row above.
		base: "ml-2.5 pb-1",
		closing: "overflow-hidden",
	},
});

export const startedRowClasses = tv({
	slots: {
		row: "group",
		session: [
			focusRing,
			// The rows touch, so the ring goes inside.
			"focus-visible:-outline-offset-2",
			// As the lines of a run, the fill begins 8 points before the text. It is that of the other rows of the list.
			"group-hover:bg-muted/50 active:bg-muted selected:bg-primary/8 selected:group-hover:bg-primary/8 selected:active:bg-muted corner-squircle -ml-2 h-7 cursor-default flex-row items-center gap-2 rounded-lg px-2",
		],
		title: "text-foreground pointer-coarse:text-subheadline min-w-0 flex-1 text-[13px]",
		draft: "text-tertiary",
		draftPlace: "shrink-0 justify-center",
		// How many are under it.
		size: "text-tertiary shrink-0 flex-row items-center gap-1",
		sizeText: "text-tertiary pointer-coarse:text-footnote/5 text-xs tabular-nums",
		age: "text-tertiary pointer-coarse:text-footnote/5 shrink-0 text-xs tabular-nums",
		marks: "shrink-0 flex-row items-center gap-1.5",
		mark: "rounded-full",
		// Over the mark, which goes meanwhile.
		stop: "absolute top-0.5 right-0.5",
		whole: "max-w-[320px]",
	},
	variants: {
		/** With large text the title has the whole width, and the rest goes under it. */
		isStacked: { true: { session: "flex-wrap", title: "basis-full" } },
		/** It ended, and stays to be opened. */
		isFinished: { true: { title: "text-muted-foreground" } },
		/** The open session is somewhere under it, and has no row of its own. */
		holdsOpen: { true: { session: "bg-primary/8 group-hover:bg-primary/8" } },
		/** The mint leaves the amber less than 3 to 1 in the light appearance, so the mark has the sidebar around it. */
		isMarked: { true: { mark: "bg-sidebar -m-0.5 p-0.5" } },
		showsStop: { true: { marks: "opacity-0" } },
		/** A finger needs 44 points. What stands beside a title of two lines is on the first one. */
		isPhone: {
			true: { session: "h-auto min-h-11 items-start py-3", stop: "top-2.5" },
		},
	},
});
