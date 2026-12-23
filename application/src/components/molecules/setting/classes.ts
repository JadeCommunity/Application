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
				base: "items-start gap-2 px-4 py-3",
				title: "text-[13px] font-medium",
				description: "text-xs/[17px]",
			},
		},
		// The control stands under the texts. One that is not wide goes beside them where the card, which is the container, has
		// room for both. A phone has no such container.
		wide: {
			true: { base: "items-stretch" },
			false: { base: "@md:flex-row @md:items-center @md:gap-4", texts: "min-w-0 @md:flex-1" },
		},
	},
});
