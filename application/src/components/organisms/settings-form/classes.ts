import { tv } from "tailwind-variants/lite";

export const settingsFormClasses = tv({
	slots: {
		base: "gap-8",
		group: "gap-2",
		// On the line of the texts in the items, as the headings and the footers of iOS.
		heading: "text-muted-foreground text-body mx-4 font-semibold",
		footers: "mx-4 gap-1.5",
		footer: "text-muted-foreground text-footnote",
		pictures: "flex-col items-stretch",
	},
});
