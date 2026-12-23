import { tv } from "tailwind-variants/lite";

export const commandOptionClasses = tv({
	slots: {
		base: "min-w-0 flex-1 flex-row items-center gap-3",
		label: "text-foreground min-w-0 flex-1 truncate text-[13px]",
		keys: "text-tertiary shrink-0 text-xs",
	},
});
