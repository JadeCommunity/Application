import { tv } from "tailwind-variants/lite";

export const tooltipClasses = tv({
	slots: {
		base: "border-border bg-card corner-squircle flex-row items-baseline gap-2 rounded-md border px-2 py-1 shadow-md transition-opacity duration-150 ease-out",
		starting: "opacity-0",
		// better-motion: an exit runs shorter than its enter.
		ending: "opacity-0 duration-100",
		label: "text-foreground shrink text-xs",
		keys: "text-tertiary shrink-0 text-xs",
	},
});
