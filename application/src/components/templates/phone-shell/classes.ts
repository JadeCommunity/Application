import { tv } from "tailwind-variants/lite";

import { textSelection } from "../../text-selection";

export const phoneShellClasses = tv({
	slots: {
		base: "bg-background flex-1",
		actions: "flex-row items-center gap-1",
		list: [textSelection, "bg-background flex-1"],
		panel: [textSelection, "bg-background flex-1"],
		notices: "pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]",
		views: [
			textSelection,
			"bg-background flex-1 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]",
		],
	},
	variants: {
		// The composer goes up with the keyboard, which covers the lower inset.
		hasKeyboard: {
			true: { panel: "pb-[env(keyboard-inset-height)]" },
			false: { panel: "pb-[env(safe-area-inset-bottom)]" },
		},
		// Under the header. The transcript under them keeps that room too, which shows only at its very top.
		hasNotices: { true: { notices: "pt-[env(safe-area-inset-top)]" }, false: {} },
	},
	defaultVariants: { hasKeyboard: false, hasNotices: false },
});
