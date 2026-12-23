import { tv } from "tailwind-variants/lite";

export const settingClasses = tv({
	slots: {
		base: "border-border border-b last:border-b-0",
		label: "text-foreground",
	},
	variants: {
		touch: {
			true: { base: "gap-2 py-4", label: "text-base" },
			false: { base: "min-h-13 flex-row items-center justify-between gap-4 py-3", label: "text-[13px]" },
		},
	},
});
