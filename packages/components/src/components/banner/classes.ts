import { tv } from "tailwind-variants/lite";

export const bannerClasses = tv({
	slots: {
		base: "items-center px-6 pt-4 pb-2",
		// The corners share their center with those of the button inside: its 8 points, the padding and the border.
		surface:
			"border-border bg-card corner-squircle w-full max-w-[560px] flex-row items-start gap-2 rounded-[21px] border p-3 transition-opacity duration-150 ease-out",
		starting: "opacity-0",
		text: "text-foreground min-w-0 flex-1 py-1 text-[13px]",
	},
});
