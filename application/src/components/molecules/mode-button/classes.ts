import { tv } from "tailwind-variants/lite";

export const modeButtonClasses = tv({
	slots: {
		warning: "flex-row items-start gap-1.5",
		warningIcon: "text-attention mt-0.5 shrink-0",
		warningText: "text-foreground text-subheadline min-w-0 flex-1",
	},
});
