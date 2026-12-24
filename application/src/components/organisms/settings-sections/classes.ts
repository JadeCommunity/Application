import { tv } from "tailwind-variants/lite";

export const settingsSectionsClasses = tv({
	slots: {
		base: "gap-6",
		section: "gap-2",
		// On the line of the texts in the items.
		texts: "mx-4 gap-0.5",
		title: "text-foreground font-medium",
		description: "text-muted-foreground",
	},
	variants: {
		touch: {
			true: { title: "text-base", description: "text-sm" },
			false: { title: "text-[13px]", description: "text-xs/[17px]" },
		},
	},
});
