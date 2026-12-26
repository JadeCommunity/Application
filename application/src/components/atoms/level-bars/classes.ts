import { tv } from "tailwind-variants/lite";

export const levelBarsClasses = tv({
	slots: {
		base: "flex-row items-stretch",
		// The whole height of the row belongs to a bar, however low it is.
		slot: "items-center justify-end pb-1.5",
		bar: "bg-foreground/20 corner-squircle rounded-[2px]",
	},
	variants: {
		isLit: { true: {} },
		isTaken: { true: {} },
	},
	compoundVariants: [
		{ isLit: true, isTaken: false, class: { bar: "bg-foreground" } },
		{ isLit: true, isTaken: true, class: { bar: "bg-primary" } },
	],
});
