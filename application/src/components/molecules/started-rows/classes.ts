import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

const part = [
	focusRing,
	// The rows nearly touch, so the ring goes inside.
	"focus-visible:-outline-offset-2",
	"corner-squircle h-[30px] cursor-default flex-row items-center gap-2 rounded-sm px-2.5",
];

export const startedRowsClasses = tv({
	slots: {
		// A segmented list under the row of the session, with the texts of both on one line.
		base: "gap-0.5 px-2 pt-1 pb-2",
		heading: [part, "group bg-foreground/5 hover:bg-foreground/9 active:bg-foreground/12"],
		headingLabel: "text-muted-foreground flex-1 text-xs",
		count: "text-tertiary text-xs tabular-nums",
	},
	variants: {
		isFirst: { true: { heading: "corner-squircle rounded-t-xl" } },
		isLast: { true: { heading: "corner-squircle rounded-b-xl" } },
	},
});

export const startedRowClasses = tv({
	slots: {
		row: "group",
		session: [
			part,
			"bg-foreground/5 group-hover:bg-foreground/9 active:bg-foreground/12",
			"selected:bg-primary/12 selected:group-hover:bg-primary/16 corner-squircle selected:rounded-xl",
		],
		title: "text-foreground min-w-0 flex-1 text-[13px]",
		// How many are under it.
		size: "text-tertiary shrink-0 flex-row items-center gap-1",
		sizeText: "text-tertiary text-xs tabular-nums",
		age: "text-tertiary shrink-0 text-xs tabular-nums",
		marks: "shrink-0 flex-row items-center gap-2",
		// Over the mark, which goes meanwhile.
		stop: "absolute top-[3px] right-1",
		whole: "max-w-[320px]",
	},
	variants: {
		isFirst: { true: { session: "corner-squircle rounded-t-xl" } },
		isLast: { true: { session: "corner-squircle rounded-b-xl" } },
		/** It ended, and stays to be opened. */
		isFinished: { true: { title: "text-muted-foreground" } },
		/** The open session is somewhere under it, and has no row of its own. */
		holdsOpen: { true: { session: "bg-primary/8 group-hover:bg-primary/12" } },
		showsStop: { true: { marks: "opacity-0" } },
	},
});
