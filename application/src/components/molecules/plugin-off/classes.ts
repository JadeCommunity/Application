import { tv } from "tailwind-variants/lite";

export const pluginOffClasses = tv({
	slots: {
		// The corners share their center with those of the button inside: its 8 points, the padding and the border.
		base: "border-border bg-card corner-squircle w-full flex-row items-center gap-2 rounded-[21px] border p-3",
		icon: "text-muted-foreground shrink-0",
		text: "text-foreground pointer-coarse:text-subheadline min-w-0 flex-1 text-[13px]",
	},
});
