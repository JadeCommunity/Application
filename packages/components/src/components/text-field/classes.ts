import { tv } from "tailwind-variants/lite";

export const textFieldClasses = tv({
	slots: {
		base: "bg-card corner-squircle min-w-0 flex-row items-center gap-1 rounded-lg",
		input: "min-w-0 flex-1",
	},
	variants: {
		touch: {
			true: { base: "h-11 px-[15px]", input: "text-base" },
			false: { base: "h-7 px-[11px]", input: "text-[13px]" },
		},
	},
});
