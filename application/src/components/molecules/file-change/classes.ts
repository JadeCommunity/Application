import { tv } from "tailwind-variants/lite";

export const fileChangeClasses = tv({
	slots: {
		base: "border-border bg-card border-t",
		// On a phone the field stands on the keyboard, where its buttons take the first press.
		writing: "absolute inset-x-0 bottom-0 px-2.5 pt-2",
		// The comments whose lines are not there.
		comments: "gap-2 p-2.5",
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
		note: "mx-2.5 my-2",
		begin: "bg-primary corner-squircle size-4 items-center justify-center rounded",
		beginIcon: "text-primary-foreground",
		keys: "bg-popover border-border corner-squircle absolute right-2 bottom-2 rounded-md border px-2 py-1 shadow-sm",
		keysText: "text-muted-foreground text-xs/4",
		ring: "corner-squircle outline-primary absolute inset-0 rounded-[7px] outline-2 -outline-offset-2",
	},
	variants: { fills: { true: { base: "flex-1", lines: "flex-1" } } },
});
