import { tv } from "tailwind-variants/lite";

export const imagePagesClasses = tv({
	slots: {
		base: "bg-background flex-1 motion-safe:transition-colors motion-safe:duration-200",
		pages: "flex-1",
		// The space between two pages shows only while a finger moves them.
		track: "flex-1 gap-5",
		page: "h-full w-full",
		zoom: "flex-1",
		header: "absolute inset-x-0 top-0",
		failure: "flex-1 items-center justify-center gap-3",
		failureText: "text-muted-foreground text-base",
		actions: "flex-row items-center gap-1",
	},
	variants: {
		/** Only the image shows, on black as in the photos of the system. */
		isBare: { true: { base: "bg-black" } },
	},
});
