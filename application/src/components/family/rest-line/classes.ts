import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";

export const restLineClasses = tv({
	slots: {
		// As the line that says what a turn does, whose place it takes.
		base: [conversationWidth, "flex-row items-center gap-2 self-center pb-4"],
		text: "text-muted-foreground min-w-0 shrink text-[13px]/5",
		stop: "ml-1",
	},
});
