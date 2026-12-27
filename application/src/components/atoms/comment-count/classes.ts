import { tv } from "tailwind-variants/lite";

export const commentCountClasses = tv({
	slots: {
		base: "shrink-0 flex-row items-center gap-1",
		icon: "text-primary",
		count: "text-muted-foreground pointer-coarse:text-footnote text-xs tabular-nums",
	},
});
