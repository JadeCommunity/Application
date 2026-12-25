import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

/** The height of a line, and the space between two, as in the queue, which can stand under the card. */
export const LINE = 36;
export const GAP = 2;

/** The edge of the surface over the first line. */
export const EDGE = 1;

const line = [
	focusRing,
	// The lines nearly touch, so the ring goes inside.
	"focus-visible:-outline-offset-2",
	"group bg-muted corner-squircle h-9 cursor-default flex-row items-center gap-2 rounded-sm px-3",
];

export const familyCardClasses = tv({
	slots: {
		// As wide as the card of a request, which takes the same place (D-0142).
		base: "mx-[21px] shrink-0 overflow-hidden",
		surface: "border-border bg-muted corner-squircle absolute inset-0 border-x border-t",
		// It keeps to the top, so the lines come out from behind the field.
		content: "shrink-0 px-px pt-px",
		// Nothing of the transcript shows between two lines.
		lines: "bg-background corner-squircle gap-0.5",
		head: line,
		headIcon: "text-tertiary shrink-0",
		headText: "text-foreground min-w-0 flex-1 text-[13px]",
		cost: "text-tertiary min-w-12 shrink-0 text-right text-xs tabular-nums @max-md/composer:hidden",
		rows: "shrink-0",
		rowsContent: "gap-0.5",
		row: "group",
		session: [line, "group-hover:bg-foreground/12 active:bg-foreground/16"],
		title: "text-foreground min-w-0 shrink text-[13px] @max-md/composer:flex-1",
		doing: "text-tertiary min-w-16 flex-1 text-right text-xs @max-md/composer:hidden",
		stop: "bg-muted absolute top-1.5 right-1.5",
		whole: "max-w-[480px]",
	},
	variants: {
		/** The card of a request is over it, and both are one surface. */
		isUnder: {
			true: {},
			false: {
				surface: "corner-squircle rounded-t-2xl",
				lines: "corner-squircle rounded-t-[15px]",
				head: "corner-squircle rounded-t-[15px]",
			},
		},
		/** It ended, and stays to be opened. */
		rests: { true: { title: "text-muted-foreground" } },
	},
	defaultVariants: { isUnder: false },
});
