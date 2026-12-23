import { tv } from "tailwind-variants/lite";

export const sessionPathClasses = tv({
	slots: {
		base: "min-w-0 flex-1 flex-row items-center gap-2",
		project: "text-muted-foreground text-[13px]",
		separator: "text-tertiary text-[13px]",
		title: "text-foreground min-w-0 shrink truncate text-[13px] font-medium",
	},
});
