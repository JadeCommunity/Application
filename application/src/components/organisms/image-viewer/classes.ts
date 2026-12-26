import { tv } from "tailwind-variants/lite";

export const imageViewerClasses = tv({
	slots: {
		base: "flex-1",
		// The theme decides it, so that the buttons and the texts on it read as anywhere else, over whatever is behind.
		backdrop: "bg-background/85 backdrop-blur-2xl",
		stage: "flex-1 items-center justify-center",
		image: "corner-squircle rounded-xl",
		edge: "border-foreground/12 corner-squircle pointer-events-none absolute inset-0 rounded-xl border",
		// The first control of the view takes the keyboard, and closing is what a person wants most.
		actions: "absolute top-3 right-3 flex-row-reverse gap-1",
		previous: "absolute left-3",
		next: "absolute right-3",
		caption: "pointer-events-none absolute inset-x-16 bottom-3 items-center",
		captionText: "text-muted-foreground text-center text-[13px]",
		failure: "items-center gap-3",
		failureText: "text-muted-foreground text-sm",
	},
	variants: {
		/** On a phone the clock, the camera and the indicator at the bottom stand over the edges. */
		touch: {
			true: {
				actions: "mt-[env(safe-area-inset-top)] mr-[env(safe-area-inset-right)]",
				caption: "mb-[env(safe-area-inset-bottom)]",
			},
		},
	},
});
