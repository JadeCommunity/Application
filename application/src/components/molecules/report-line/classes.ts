import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";
import { openingLine } from "../../opening-line";

export const reportLineClasses = tv({
	slots: {
		base: [conversationWidth, "self-center"],
		// The line of a step with a stronger text, because the answer under it is about this.
		line: [openingLine, "-mx-2 h-7 cursor-default flex-row items-center gap-2 px-2"],
		icon: "text-tertiary shrink-0",
		title: "text-foreground min-w-0 shrink text-[13px]",
		details: "gap-2 pt-1 pb-2 pl-[22px]",
		note: "text-muted-foreground text-xs/5",
		text: "text-foreground text-[13px]/5",
		open: "self-start",
		whole: "max-w-[480px]",
	},
});
