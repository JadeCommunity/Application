import { tv } from "tailwind-variants/lite";

export const bannerClasses = tv({
	slots: {
		base: "items-center px-6 pt-4 pb-2",
		// The corners share their center with those of the button inside: its 8 points, the padding and the border.
		surface:
			"border-border bg-card corner-squircle w-full flex-row items-start gap-2 rounded-[21px] border p-3 transition-opacity duration-150 ease-out",
		starting: "opacity-0",
		// In the middle of the first line, which is as high as a button.
		mark: "h-7 shrink-0 justify-center pl-1",
		dot: "bg-attention h-2 w-2 rounded-full",
		text: "text-foreground pointer-coarse:text-subheadline min-w-0 flex-1 py-1 text-[13px]",
	},
	variants: {
		/** Its button is as high as a finger needs, and the first line of the text stands in the middle of that. */
		touch: { true: { mark: "h-11", text: "py-3" } },
	},
});
