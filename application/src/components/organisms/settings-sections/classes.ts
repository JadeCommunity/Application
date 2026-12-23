import { tv } from "tailwind-variants/lite";

export const settingsSectionsClasses = tv({
	slots: {
		base: "gap-6",
		section: "gap-2",
		title: "text-foreground font-medium",
		card: "",
	},
	variants: {
		touch: {
			// The lists of a phone have a border of their own, so a card around them would be a second one.
			true: { title: "text-base" },
			false: {
				// On the line of the texts in the card: its border and the padding of a row.
				title: "mx-[17px] text-[13px]",
				card: "border-border bg-card corner-squircle @container rounded-xl border",
			},
		},
	},
});
