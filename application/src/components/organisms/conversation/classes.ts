import { tv } from "tailwind-variants/lite";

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
		fade: "from-background to-background/0 absolute inset-x-6 bottom-5 h-14 bg-linear-to-t from-60%",
		unavailable: "absolute inset-x-0 top-0",
		composer: "absolute inset-x-0 bottom-0 items-center px-6 pb-2",
	},
});
