import { focusRing, outerFocusRing } from "@jade/components/focus-ring";
import { pressScale } from "@jade/components/press-scale";
import { tv } from "tailwind-variants/lite";

export const draftImagesClasses = tv({
	slots: {
		base: "w-full shrink-0 gap-2",
		// The ring of an image that the keyboard reached is outside of it, and the row would cut it.
		row: "-m-1 shrink-0",
		rowContent: "flex-row gap-2 p-1",
		// The corners share their center with those of the field: its 21 points, less the padding and the border.
		image:
			"group bg-muted corner-squircle h-14 w-14 cursor-default items-center justify-center rounded-lg active:opacity-80",
		picture: "corner-squircle h-14 w-14 rounded-lg",
		edge: [
			outerFocusRing,
			"border-foreground/12 corner-squircle pointer-events-none absolute inset-0 rounded-lg border",
		],
		remove: [
			focusRing,
			// Around it is the image, which can have any color, so the ring goes inside.
			"focus-visible:-outline-offset-2",
			pressScale,
			"border-border bg-card hover:bg-muted absolute top-0.5 right-0.5 h-5 w-5 cursor-default items-center justify-center rounded-full border",
		],
		removeIcon: "text-foreground",
		adding: "bg-muted corner-squircle h-14 w-14 items-center justify-center rounded-lg",
		// The ring of what works, as in the send button.
		ring: "border-muted-foreground/30 border-t-primary motion-reduce:border-primary h-3.5 w-3.5 animate-spin rounded-full border-2 motion-reduce:animate-none",
		notice: "cursor-default flex-row items-start gap-2 px-1",
		noticeIcon: "text-attention mt-0.5 shrink-0",
		noticeTexts: "min-w-0 flex-1 gap-1",
		noticeText: "text-foreground text-[13px]/5",
		// As high as a line of the text, with the button reaching over it.
		noticeClose: "-my-1",
	},
});
