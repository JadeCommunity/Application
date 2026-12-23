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
			true: { base: "gap-3 py-4", title: "text-base", description: "text-sm" },
			false: {
				base: "flex-row items-center gap-4 px-4 py-3",
				texts: "min-w-0 flex-1",
				title: "text-[13px] font-medium",
				description: "text-xs",
			},
		},
	},
});
