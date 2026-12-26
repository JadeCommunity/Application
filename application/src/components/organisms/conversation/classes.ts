import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";

export const conversationClasses = tv({
	slots: {
		// The composer can come from a place that reaches out of the panel, with the long text of a link.
		base: "flex-1 overflow-hidden",
		reader: "flex-1",
		transcript: "flex-1",
		transcriptContent: "gap-6 px-6 pt-8",
		// Under the field and beside its lower corners the transcript is gone, so that no line looks cut there or passes
		// behind the row of the controls. The sides are those of the content, which leaves the scroll bar alone.
		ground: "bg-background absolute inset-x-6 bottom-0 h-5",
		header: "absolute inset-x-0 top-0",
		fade: "from-background to-background/0 absolute inset-x-6 bottom-5 h-14 bg-linear-to-t from-60%",
		keyboardRoom: "pb-[env(keyboard-inset-height)]",
		unavailable: "absolute inset-x-0 top-0",
		// At the right, because the steps and the answers start at the left.
		toEnd: "absolute inset-x-0 mb-2 items-center px-6",
		toEndColumn: [conversationWidth, "items-end"],
		toEndSurface: "border-border bg-card corner-squircle rounded-[9px] border shadow-sm",
		composer: "absolute inset-x-0 bottom-0 items-center px-6",
	},
	variants: {
		// The transcript passes under the header of the system.
		isPhone: {
			true: {
				ground: "inset-x-0",
				fade: "inset-x-0",
				toEnd: "px-3",
				// Nearer to the sides than the text, as a bar of the system. index.tsx has the space under it.
				composer: "pr-[calc(env(safe-area-inset-right)+8px)] pl-[calc(env(safe-area-inset-left)+8px)]",
			},
		},
	},
});
