import { tv } from "tailwind-variants/lite";

export const imageDropAreaClasses = tv({
	slots: {
		base: "flex-1",
		// It covers what is under it only so far that its text is easy to read over that.
		cover: "bg-background/90 pointer-events-none absolute inset-0 p-3",
		target:
			"border-primary bg-primary/5 corner-squircle flex-1 items-center justify-center gap-2 rounded-xl border-2 border-dashed",
		icon: "text-primary",
		text: "text-foreground text-sm font-medium",
	},
});
