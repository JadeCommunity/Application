import { tv } from "tailwind-variants/lite";

export const fileChangeClasses = tv({
	slots: {
		base: "border-border bg-card border-t",
		note: "text-muted-foreground pointer-coarse:text-subheadline px-3 py-2 text-xs/4",
		sentence: "text-muted-foreground pointer-coarse:text-subheadline text-xs/4",
		waiting: "flex-row items-center gap-2 px-3 py-2",
		problem: "items-start gap-2 px-3 py-2",
		problemText: "text-foreground pointer-coarse:text-subheadline text-xs/4",
	},
	variants: {
		/** It has a page of its own, on the ground of that, and keeps clear of the header. */
		isPage: {
			true: {
				base: "flex-1 border-t-0 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]",
			},
		},
	},
});

export const patchLinesClasses = tv({
	slots: {
		base: "overflow-hidden",
		lines: "",
		ring: "corner-squircle outline-primary absolute inset-0 rounded-[7px] outline-2 -outline-offset-2",
	},
	variants: { fills: { true: { base: "flex-1", lines: "flex-1" } } },
});
