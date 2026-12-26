import { tv } from "tailwind-variants/lite";

export const hostStatusClasses = tv({
	slots: {
		// Over the first group of the list, which has its own space above it.
		row: "px-2 pt-4",
		dot: "bg-attention mt-2 h-2 w-2 shrink-0 rounded-full",
		alone: "items-center gap-4 px-6 pt-20",
		icon: "text-tertiary",
		texts: "items-center gap-1",
		title: "text-foreground text-center text-[17px]/6 font-medium",
		reason: "text-muted-foreground text-center text-[15px]/5",
		buttons: "flex-row flex-wrap gap-2",
	},
	variants: {
		isAlone: { true: { buttons: "justify-center" } },
	},
});
