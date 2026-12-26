import { tv } from "tailwind-variants/lite";

export const titleMenuClasses = tv({
	slots: {
		base: "min-h-11 min-w-0 flex-row items-center justify-center gap-1",
		title: "text-foreground text-body min-w-0 shrink truncate font-semibold",
		arrow: "text-muted-foreground shrink-0",
	},
});
