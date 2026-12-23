import { tv } from "tailwind-variants/lite";

export const settingClasses = tv({
	slots: {
		base: "border-border border-b last:border-b-0",
		texts: "gap-0.5",
		title: "text-foreground",
		description: "text-muted-foreground",
	},
	variants: {
		touch: {
			true: { base: "py-4", title: "text-base", description: "text-sm" },
			false: { base: "px-4 py-3", title: "text-[13px] font-medium", description: "text-xs" },
		},
		// Where the control stands: beside the texts, or under them with the space of its sides below it.
		beside: {
			true: { base: "flex-row items-center gap-4", texts: "min-w-0 flex-1" },
			false: { base: "gap-3 pb-4" },
		},
	},
});
