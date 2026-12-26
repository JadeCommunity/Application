import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";

export const reportLineClasses = tv({
	slots: {
		base: [conversationWidth, "self-center"],
		icon: "text-tertiary shrink-0",
		// Stronger than the line of a step, because the answer under it is about this.
		title: "text-foreground pointer-coarse:text-subheadline min-w-0 shrink text-[13px]",
		room: "min-w-0 flex-1",
		// They keep their place at the end, and a long title gives way to them.
		ending: "text-muted-foreground pointer-coarse:text-footnote shrink-0 text-xs",
		facts: "text-tertiary pointer-coarse:text-footnote shrink-0 text-xs tabular-nums",
		details: "gap-2 pt-1 pb-2 pl-[22px]",
		note: "text-muted-foreground pointer-coarse:text-footnote/5 text-xs/5",
		text: "text-foreground pointer-coarse:text-subheadline text-[13px]/5",
		open: "self-start",
	},
	variants: {
		hasFailed: { true: { ending: "text-negative" } },
	},
});
