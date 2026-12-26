import { tv } from "tailwind-variants/lite";

export const sessionListClasses = tv({
	slots: {
		base: "flex-1",
		tools: "mx-2 flex-row items-center gap-2",
		search: "flex-1",
		sessions: "flex-1",
		sessionsContent: "px-2 pb-4",
		// The room of the header of a phone.
		header: "absolute inset-x-0 top-0 pt-[env(safe-area-inset-top)]",
		// The room of the bar with the search, also while that stands on the keyboard.
		end: "pb-[env(safe-area-inset-bottom)]",
		group: "pt-6",
		groupLabel: "text-tertiary pointer-coarse:text-footnote px-2 pb-2 text-xs",
		empty: "text-tertiary pointer-coarse:text-subheadline px-2 pt-6 text-[13px]",
		footer: "px-2 pb-2",
	},
	variants: {
		// The content goes on under the bars and the keyboard, and rests clear of them.
		hasBars: {
			true: {
				sessionsContent:
					"pt-[env(safe-area-inset-top)] pr-[calc(env(safe-area-inset-right)+8px)] pl-[calc(env(safe-area-inset-left)+8px)]",
			},
		},
	},
});
