import { tv } from "tailwind-variants/lite";

export const levelBarsClasses = tv({
	slots: {
		base: "flex-row items-stretch",
		// The whole height of the row belongs to a bar, however low it is.
		slot: "corner-squircle my-0.5 items-center justify-end rounded-sm pb-1",
		bar: "bg-foreground/20 corner-squircle rounded-[2px]",
	},
	variants: {
		isLit: { true: {} },
		isTaken: { true: {} },
		isPointed: { true: { slot: "bg-foreground/14" } },
	},
	compoundVariants: [
		{ isLit: true, isTaken: false, class: { bar: "bg-foreground" } },
		{ isLit: true, isTaken: true, class: { bar: "bg-primary" } },
	],
});
