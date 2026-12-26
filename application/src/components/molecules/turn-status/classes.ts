import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";

export const turnStatusClasses = tv({
	slots: {
		base: [conversationWidth, "gap-3 self-center pb-4"],
		line: "min-h-5 flex-row items-start gap-2",
		// As wide as the icon of a step, so that the texts of both start at the same place.
		mark: "h-5 w-3.5 shrink-0 items-center justify-center",
		// The marks of the session list. With less motion a closed ring stands still, since an arc that stands still looks
		// stuck.
		working:
			"border-muted-foreground/30 border-t-primary motion-reduce:border-primary h-3 w-3 animate-spin rounded-full border-2 motion-reduce:animate-none",
		waiting: "bg-attention h-2 w-2 rounded-full",
		stopped: "text-tertiary",
		failed: "text-attention",
		texts: "min-w-0 flex-1",
		text: "text-muted-foreground pointer-coarse:text-subheadline text-[13px]/5",
		error: "text-foreground pointer-coarse:text-subheadline min-w-0 flex-1 text-[13px]/5",
		code: "bg-foreground/6 pointer-coarse:text-footnote font-mono text-xs",
		refresh: "ml-[22px] self-start",
		log: "border-border bg-card corner-squircle ml-[22px] max-h-40 rounded-lg border",
		logContent: "px-3 py-2",
		logText: "text-muted-foreground pointer-coarse:text-footnote/5 font-mono text-xs/5",
	},
});
