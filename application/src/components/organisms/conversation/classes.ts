import { tv } from "tailwind-variants/lite";

export const conversationClasses = tv({
	slots: {
		base: "flex-1",
		transcript: "flex-1",
		transcriptContent: "gap-6 px-6 pt-8",
		// The transcript is gone below the composer and beside its lower half, so nothing looks cut there. The sides are those
		// of the content, which leaves the scroll bar alone.
		fade: "from-background to-background/0 absolute inset-x-6 bottom-0 h-20 bg-linear-to-t from-25%",
		composer: "absolute inset-x-0 bottom-0 items-center px-6 pb-5",
	},
});
