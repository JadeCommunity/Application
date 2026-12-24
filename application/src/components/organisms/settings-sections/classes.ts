import { tv } from "tailwind-variants/lite";

export const settingsSectionsClasses = tv({
	slots: {
		base: "gap-6",
		section: "gap-2",
		// On the line of the texts in the items.
		title: "text-foreground mx-4 font-medium",
	},
	variants: {
		touch: {
			true: { title: "text-base" },
			false: { title: "text-[13px]" },
		},
	},
});
