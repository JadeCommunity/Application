import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";

export const stepRunClasses = tv({
	slots: {
		base: [conversationWidth, "@container/run self-center"],
		// The step of this moment gives way after what says that something failed.
		shown: "min-w-0 shrink flex-row items-center gap-2",
		summary: "text-muted-foreground pointer-coarse:text-subheadline min-w-0 shrink text-[13px]",
		asks: "text-foreground pointer-coarse:text-subheadline shrink-0 text-[13px]",
		added: "text-positive pointer-coarse:text-footnote shrink-0 text-xs tabular-nums @max-md/run:hidden",
		removed: "text-negative pointer-coarse:text-footnote shrink-0 text-xs tabular-nums @max-md/run:hidden",
		failure: "min-w-[48px] shrink-[1000] flex-row items-center gap-1.5",
		failed: "text-negative pointer-coarse:text-footnote shrink-0 text-xs",
		failedStep: "text-tertiary pointer-coarse:text-footnote min-w-0 shrink truncate text-xs @max-md/run:hidden",
		room: "min-w-0 flex-1",
		count: "text-tertiary pointer-coarse:text-footnote shrink-0 text-xs tabular-nums @max-md/run:hidden",
	},
	variants: {
		/** It goes on in another line. */
		isLarge: { true: { asks: "shrink" } },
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
		earlier: "text-tertiary pointer-coarse:text-subheadline min-w-0 flex-1 text-[13px]",
	},
	variants: {
		/** What it holds shows only as far as its room is open. */
		isMoving: { true: { room: "overflow-hidden" } },
	},
});
