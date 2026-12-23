import { tv } from "tailwind-variants/lite";

export const searchFieldClasses = tv({
	slots: {
		base: "bg-muted corner-squircle h-7 flex-row items-center gap-2 rounded-lg px-2.5",
		icon: "text-tertiary",
		input: "text-foreground placeholder:text-tertiary min-w-0 flex-1 text-[13px]",
	},
});
