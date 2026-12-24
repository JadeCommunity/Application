import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";
import { openingLine } from "../../opening-line";

export const stepRunClasses = tv({
	slots: {
		base: [conversationWidth, "self-center"],
		// As the line of a step, which it stands over.
		line: [openingLine, "-mx-2 h-7 cursor-default flex-row items-center gap-2 px-2"],
		text: "text-tertiary text-[13px]",
	},
});
