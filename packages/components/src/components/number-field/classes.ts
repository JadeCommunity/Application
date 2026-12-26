import { tv } from "tailwind-variants/lite";

export const numberFieldClasses = tv({
	slots: {
		// The edge and the ring are those of a `Field`.
		base: "bg-card focus-within:ring-primary/25 corner-squircle flex-row items-center overflow-hidden rounded-lg border focus-within:ring-2",
		input: "text-foreground caret-primary placeholder:text-tertiary h-full min-w-0 flex-1 tabular-nums",
		steps: "h-full w-6",
		step: "enabled:hover:bg-tertiary/10 enabled:active:bg-tertiary/25 flex-1 cursor-default items-center justify-center",
		stepIcon: "text-tertiary",
		beside: "flex-row items-center justify-end gap-3",
	},
	variants: {
		touch: {
			true: { base: "h-11", input: "text-body pl-[15px]", steps: "w-11" },
			false: { base: "h-7", input: "pl-[11px] text-[13px]" },
		},
		isPlain: { true: {}, false: {} },
		invalid: {
			true: { base: "border-negative" },
			false: { base: "border-border hover:border-tertiary/50 focus-within:border-primary" },
		},
	},
	compoundVariants: [
		// The number stands beside the stepper as a value of a row, and its row is the field.
		{ isPlain: true, class: { base: "h-auto w-20 rounded-none border-0 bg-transparent focus-within:ring-0" } },
		{ isPlain: true, class: { input: "text-muted-foreground h-auto pl-0 text-right", steps: "hidden" } },
	],
	defaultVariants: { invalid: false, isPlain: false },
});
