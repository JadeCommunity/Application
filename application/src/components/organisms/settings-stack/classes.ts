import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

import { textSelection } from "../../text-selection";

export const settingsStackClasses = tv({
	slots: {
		base: "bg-background flex-1",
		screen: [textSelection, "bg-background flex-1"],
		content: "flex-1",
		// The room of the header, which the content fades out under.
		header: "absolute inset-x-0 top-0 pt-[env(safe-area-inset-top)]",
		// It scrolls under the header, which has no color of ours. On an iPhone Duo the system puts the buttons of the header at
		// the right side, and reports it as an inset.
		contentInside:
			"pt-[calc(env(safe-area-inset-top)+8px)] pr-[calc(env(safe-area-inset-right)+16px)] pb-[calc(env(safe-area-inset-bottom)+16px)] pl-[calc(env(safe-area-inset-left)+16px)]",
		page: [
			focusRing,
			"active:bg-muted border-border h-13 flex-row items-center gap-3 border-b",
			// The rows touch, so the ring goes inside.
			"focus-visible:-outline-offset-2",
		],
		pageTitle: "text-foreground min-w-0 flex-1 truncate text-base",
		pageArrow: "text-tertiary",
	},
});
