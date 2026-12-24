import { tv } from "tailwind-variants/lite";

export const numberFieldClasses = tv({
	slots: {
		// The edge and the ring are those of a `Field`.
		base: "bg-card focus-within:ring-primary/25 corner-squircle flex-row items-center overflow-hidden rounded-lg border focus-within:ring-2",
		input: "text-foreground caret-primary placeholder:text-tertiary h-full min-w-0 flex-1 tabular-nums",
		steps: "h-full w-6",
		step: "enabled:hover:bg-tertiary/10 enabled:active:bg-tertiary/25 flex-1 cursor-default items-center justify-center",
		stepIcon: "text-tertiary",
	},
	variants: {
		touch: {
			true: { base: "h-11", input: "pl-[15px] text-base", steps: "w-11" },
			false: { base: "h-7", input: "pl-[11px] text-[13px]" },
		},
		invalid: {
			true: { base: "border-negative" },
			false: { base: "border-border hover:border-tertiary/50 focus-within:border-primary" },
		},
	},
	defaultVariants: { invalid: false },
});
