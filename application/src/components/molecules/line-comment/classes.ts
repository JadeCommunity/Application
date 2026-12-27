import { tv } from "tailwind-variants/lite";

export const lineCommentClasses = tv({
	slots: {
		base: "bg-muted border-border corner-squircle gap-2 rounded-xl border p-3",
		head: "flex-row items-center gap-1.5",
		icon: "text-primary shrink-0",
		texts: "min-w-0 flex-1",
		place: "text-muted-foreground pointer-coarse:text-footnote text-xs/4",
		path: "text-foreground pointer-coarse:text-footnote text-xs/4",
		// As high as the line of text, with the buttons reaching over it.
		buttons: "-my-1.5 -mr-1.5 shrink-0 flex-row",
		text: "text-foreground pointer-coarse:text-subheadline text-[13px]/5",
		field: "corner-squircle bg-background rounded-lg px-2.5 py-1.5",
		input: "text-foreground pointer-coarse:text-body max-h-40 text-[13px]/5",
		foot: "flex-row flex-wrap items-center justify-end gap-2",
		// As high as a finger needs, over the space around the line.
		more: "-my-3.5 h-11 shrink-0 justify-center px-1",
		moreText: "text-primary text-subheadline",
	},
	variants: {
		/** Its lines are others now, which the person has to know before they send it. */
		isOutdated: { true: { icon: "text-attention" } },
		isTouch: { true: { buttons: "-my-3 -mr-2.5", foot: "gap-3" } },
	},
});
