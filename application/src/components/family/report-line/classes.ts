import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";

export const reportLineClasses = tv({
	slots: {
		base: [conversationWidth, "self-center"],
		// The line of a step, with a stronger text, because it is what the answer under it is about.
		line: [
			focusRing,
			"group hover:bg-muted/60 active:bg-muted corner-squircle -mx-2 h-7 cursor-default flex-row items-center gap-2 rounded-lg px-2",
		],
		icon: "text-tertiary shrink-0",
		title: "text-foreground min-w-0 shrink text-[13px]",
		details: "gap-3 pt-1 pb-2 pl-[22px]",
		text: "text-foreground text-[13px]/5",
		open: "self-start",
		whole: "max-w-[480px]",
	},
});
