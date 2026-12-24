import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";

export const stepRunClasses = tv({
	slots: {
		base: [conversationWidth, "self-center"],
		// As the line of a step, which it stands over.
		line: [
			focusRing,
			"hover:bg-muted/60 active:bg-muted corner-squircle -mx-2 h-7 cursor-default flex-row items-center gap-2 rounded-lg px-2",
		],
		chevron: "text-tertiary shrink-0 motion-safe:transition-transform motion-safe:duration-150",
		text: "text-tertiary text-[13px]",
	},
	variants: {
		isOpen: { true: { chevron: "rotate-90" } },
	},
});
