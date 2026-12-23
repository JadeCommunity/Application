import { tv } from "tailwind-variants/lite";

export const composerClasses = tv({
	slots: {
		// The corners share their center with those of the button inside: its 8 points, the padding and the border.
		base: "bg-card corner-squircle w-full max-w-[680px] gap-3 rounded-[21px] p-3",
		prompt: "px-1 text-sm",
		controls: "flex-row items-center justify-end gap-3",
		model: "text-muted-foreground text-[13px]",
		effort: "text-tertiary text-[13px]",
	},
});
