import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";

export const newSessionClasses = tv({
	slots: {
		base: "flex-1",
		// The room of the header of a phone.
		header: "absolute inset-x-0 top-0 pt-[env(safe-area-inset-top)]",
		content: "min-h-full items-center justify-center px-6 py-8",
		bottom:
			"absolute inset-x-0 bottom-0 items-center pr-[calc(env(safe-area-inset-right)+8px)] pl-[calc(env(safe-area-inset-left)+8px)]",
		column: [conversationWidth, "gap-3"],
		notice: "border-border corner-squircle flex-row items-start gap-3 rounded-[21px] border p-3",
		noticeIcon: "text-attention mt-0.5",
		noticeTexts: "min-w-0 flex-1 gap-1",
		noticeTitle: "text-foreground pointer-coarse:text-body text-sm font-medium",
		noticeText: "text-muted-foreground pointer-coarse:text-subheadline text-[13px]",
	},
	variants: {
		// Under the header of the system, and as near to the sides as in a conversation.
		isPhone: {
			true: {
				base: "mb-[env(keyboard-inset-height)]",
				content:
					"pt-[calc(env(safe-area-inset-top)+16px)] pr-[calc(env(safe-area-inset-right)+8px)] pb-[calc(env(safe-area-inset-bottom)+16px)] pl-[calc(env(safe-area-inset-left)+8px)]",
			},
		},
	},
});
