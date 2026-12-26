import { tv } from "tailwind-variants/lite";

import { textSelection } from "../../text-selection";

export const phoneShellClasses = tv({
	slots: {
		base: "bg-background flex-1",
		header: "text-foreground tint-primary",
		actions: "flex-row items-center gap-1",
		screen: [textSelection, "flex-1 pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]"],
	},
	variants: {
		column: {
			// The system leaves no room between its header and what is under it.
			list: { header: "bg-sidebar", screen: "bg-sidebar pt-2" },
			panel: { header: "bg-background", screen: "bg-background" },
		},
		hasKeyboard: {
			true: { screen: "pb-[env(keyboard-inset-height)]" },
			false: { screen: "pb-[env(safe-area-inset-bottom)]" },
		},
	},
	defaultVariants: { hasKeyboard: false },
});
