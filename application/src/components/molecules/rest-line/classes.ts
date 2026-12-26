import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";

export const restLineClasses = tv({
	slots: {
		// As the line that says what a turn does, whose place it takes.
		base: [conversationWidth, "flex-row flex-wrap items-center gap-x-2 gap-y-1 self-center pb-4"],
		text: "text-muted-foreground pointer-coarse:text-subheadline min-w-0 shrink text-[13px]/5",
		buttons: "flex-row gap-2",
	},
});
