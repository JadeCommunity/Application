import { tv } from "tailwind-variants/lite";

export const classes = tv({
	slots: {
		field: "bg-muted h-8 flex-row items-center gap-2 rounded-lg px-2.5",
		icon: "text-tertiary",
		input: "text-foreground placeholder:text-tertiary min-w-0 flex-1 text-[13px]",
	},
});
