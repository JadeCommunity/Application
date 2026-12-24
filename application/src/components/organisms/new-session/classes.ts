import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";

export const newSessionClasses = tv({
	slots: {
		base: "flex-1",
		content: "min-h-full items-center justify-center px-6 py-8",
		column: [conversationWidth, "gap-3"],
		notice: "border-border corner-squircle flex-row items-start gap-3 rounded-[21px] border p-3",
		noticeIcon: "text-attention mt-0.5",
		noticeTexts: "min-w-0 flex-1 gap-1",
		noticeTitle: "text-foreground text-sm font-medium",
		noticeText: "text-muted-foreground text-[13px]",
	},
});
