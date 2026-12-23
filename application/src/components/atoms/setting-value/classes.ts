import { tv } from "tailwind-variants/lite";

export const settingValueClasses = tv({
	slots: { base: "text-foreground" },
	variants: {
		touch: {
			true: { base: "text-base" },
			false: { base: "text-[13px]" },
		},
	},
});
