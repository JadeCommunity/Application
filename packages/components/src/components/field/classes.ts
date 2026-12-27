import { tv } from "tailwind-variants/lite";

export const fieldClasses = tv({
	slots: {
		// Only the ring fades. A fade of the colors would also run when the person picks another theme, behind the rest.
		base: "cursor-text border transition-shadow duration-150 ease-out",
		caret: "pointer-events-none absolute left-0 w-px",
		input: "text-foreground placeholder:text-tertiary",
		marks: "absolute overflow-hidden",
		markedText: "text-transparent",
		// `mentioned-text` of the application has the same for a text that nobody writes.
		mark: "bg-primary/20 corner-squircle rounded-sm",
	},
	variants: {
		focused: { true: {}, false: {} },
		edge: { ring: {}, still: {}, none: {} },
		invalid: {
			true: { base: "border-negative" },
			false: {},
		},
	},
	compoundVariants: [
		// Both states color a border that is always there and a ring that takes no room, so nothing moves.
		{ focused: true, edge: "ring", class: { base: "ring-primary/25 ring-2" } },
		{ focused: true, edge: "ring", invalid: false, class: { base: "border-primary" } },
		{ focused: false, edge: "ring", invalid: false, class: { base: "border-border hover:border-tertiary/50" } },
		{ edge: "still", invalid: false, class: { base: "border-border" } },
		{ edge: "none", invalid: false, class: { base: "border-transparent" } },
	],
	defaultVariants: { invalid: false, edge: "ring" },
});
