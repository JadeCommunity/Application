import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";

export const sessionMessageClasses = tv({
	slots: {
		// In the place of a message of the person, because the agent gets it as one.
		base: [conversationWidth, "items-end gap-1 self-center pl-10"],
		writer: [
			focusRing,
			"hover:bg-muted/60 active:bg-muted corner-squircle max-w-full cursor-default rounded-lg px-2 py-0.5",
		],
		writerText: "text-muted-foreground pointer-coarse:text-footnote/5 text-xs/5",
		// An edge in the place of the fill, so that nobody takes it for words of the person.
		bubble: "border-border corner-squircle max-w-[560px] rounded-xl border px-4 py-2.5",
		text: "text-foreground pointer-coarse:text-body/6.5 text-sm/6",
		whole: "max-w-[480px]",
	},
});
