import { tv } from "tailwind-variants/lite";

export const fieldClasses = tv({
	slots: {
		// Only the ring fades. A fade of the colors would also run when the person picks another theme, behind the rest.
		base: "cursor-text border transition-shadow duration-150 ease-out",
		caret: "pointer-events-none absolute left-0 w-px",
		input: "text-foreground placeholder:text-tertiary",
	},
	variants: {
		// Both states color a border that is always there and a ring that takes no room, so nothing moves.
		focused: {
			true: { base: "border-primary ring-primary/25 ring-2" },
			false: { base: "border-border hover:border-tertiary/50" },
		},
	},
});
