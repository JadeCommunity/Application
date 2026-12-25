import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";

export const stepRunClasses = tv({
	slots: {
		base: [conversationWidth, "@container/run self-center"],
		// The step of this moment gives way after what says that something failed.
		shown: "min-w-0 shrink flex-row items-center gap-2",
		summary: "text-muted-foreground min-w-0 shrink text-[13px]",
		asks: "text-foreground shrink-0 text-[13px]",
		added: "text-positive shrink-0 text-xs tabular-nums @max-md/run:hidden",
		removed: "text-negative shrink-0 text-xs tabular-nums @max-md/run:hidden",
		failure: "min-w-[48px] shrink-[1000] flex-row items-center gap-1.5",
		failed: "text-negative shrink-0 text-xs",
		failedStep: "text-tertiary min-w-0 shrink truncate text-xs @max-md/run:hidden",
		room: "min-w-0 flex-1",
		count: "text-tertiary shrink-0 text-xs tabular-nums @max-md/run:hidden",
	},
});

export const runMarkClasses = tv({
	slots: {
		base: "h-3.5 w-3.5 shrink-0 items-center justify-center",
		// The mark of a turn that runs, as under the last message. With less motion it is a closed ring.
		working:
			"border-muted-foreground/30 border-t-primary motion-reduce:border-primary h-3 w-3 animate-spin rounded-full border-2 motion-reduce:animate-none",
		asking: "bg-attention h-2 w-2 rounded-full",
		icon: "text-tertiary",
	},
});

export const stepTreeClasses = tv({
	slots: {
		room: "justify-end",
		rows: "shrink-0",
		// The rail begins under the mark of the line.
		start: "bg-foreground/15 absolute top-[23px] left-1.5 h-[5px] w-px",
		rail: "bg-foreground/15 absolute inset-y-0 w-px",
		// It goes on from where the elbow turns away, because two of them would be stronger in the same place.
		railAfterElbow: "bg-foreground/15 absolute top-[7px] bottom-0 w-px",
		// It ends in the middle of the line, whatever is open under that.
		elbow: "border-foreground/15 corner-squircle absolute top-0 h-3.5 w-2.5 rounded-bl-[7px] border-b border-l",
		earlier: "text-tertiary min-w-0 flex-1 text-[13px]",
	},
	variants: {
		/** What it holds shows only as far as its room is open. */
		isMoving: { true: { room: "overflow-hidden" } },
	},
});
