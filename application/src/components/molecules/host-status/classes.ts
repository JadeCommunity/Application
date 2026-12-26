import { tv } from "tailwind-variants/lite";

export const hostStatusClasses = tv({
	slots: {
		// Over the first group of the list, which has its own space above it.
		row: "px-2 pt-4",
		dot: "bg-attention mt-2 h-2 w-2 shrink-0 rounded-full",
		buttons: "flex-row flex-wrap gap-2",
	},
});
