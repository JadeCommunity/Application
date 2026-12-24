import { tv } from "tailwind-variants/lite";

export const projectMarkClasses = tv({
	slots: {
		base: "corner-squircle h-4 w-4 shrink-0 items-center justify-center self-center rounded",
		letter: "text-[10px] font-medium text-white",
		none: "text-tertiary shrink-0 self-center",
	},
});
