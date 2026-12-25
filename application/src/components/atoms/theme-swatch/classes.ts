import { tv } from "tailwind-variants/lite";

export const themeSwatchClasses = tv({
	slots: {
		base: "corner-squircle h-4 w-8 shrink-0 flex-row items-center justify-center gap-[3px] rounded-[5px] border",
		dot: "h-1.5 w-1.5 rounded-full",
	},
});
