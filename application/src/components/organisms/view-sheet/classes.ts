import { tv } from "tailwind-variants/lite";

import { textSelection } from "../../text-selection";

export const viewSheetClasses = tv({
	slots: {
		base: "bg-background flex-1",
		screen: [textSelection, "bg-background flex-1"],
		content: "flex-1",
		// The room of the header, which the content fades out under.
		header: "absolute inset-x-0 top-0 pt-[env(safe-area-inset-top)]",
		contentInside:
			"pt-[calc(env(safe-area-inset-top)+8px)] pr-[calc(env(safe-area-inset-right)+16px)] pb-[calc(env(safe-area-inset-bottom)+16px)] pl-[calc(env(safe-area-inset-left)+16px)]",
		end: "flex-row items-center gap-2",
		// As the mark of a session that waits in the list.
		waiting: "bg-attention h-2 w-2 rounded-full",
		arrow: "text-tertiary",
		view: "flex-1 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]",
		message: "flex-1 items-center justify-center p-6",
		messageText: "text-muted-foreground max-w-64 text-center text-sm",
	},
});
