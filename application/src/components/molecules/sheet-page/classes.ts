import { tv } from "tailwind-variants/lite";

import { textSelection } from "../../text-selection";

export const sheetPageClasses = tv({
	slots: {
		base: [textSelection, "bg-background flex-1"],
		content: "flex-1",
		// The room of the header, which the content fades out under.
		header: "absolute inset-x-0 top-0 pt-[env(safe-area-inset-top)]",
		// It scrolls under the header, which has no color of ours. On an iPhone Duo the system puts the buttons of the header at
		// the right side, and reports it as an inset.
		contentInside:
			"gap-6 pt-[calc(env(safe-area-inset-top)+8px)] pr-[calc(env(safe-area-inset-right)+16px)] pb-[calc(env(safe-area-inset-bottom)+16px)] pl-[calc(env(safe-area-inset-left)+16px)]",
		whole:
			"flex-1 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]",
	},
});
