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
		group: "pt-6",
		groupLabel: "text-tertiary px-2 pb-2 text-xs",
		empty: "text-tertiary px-2 pt-6 text-[13px]",
		footer: "px-2 pb-2",
	},
	variants: {
		// The system keeps the content clear of its bars, and not of the keyboard.
		hasBars: {
			true: {
				sessionsContent:
					"pr-[calc(env(safe-area-inset-right)+8px)] pb-[calc(env(keyboard-inset-height)+16px)] pl-[calc(env(safe-area-inset-left)+8px)]",
			},
		},
	},
});
