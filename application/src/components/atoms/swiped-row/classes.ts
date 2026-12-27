import { tv } from "tailwind-variants/lite";

/** A row that moves away from the button behind it. */
export const swipedRowClasses = tv({
	slots: {
		base: "overflow-hidden",
		behind: "absolute inset-0 items-end",
		button: "active:bg-foreground/15 h-full items-center justify-center",
		icon: "",
	},
	variants: {
		tone: {
			primary: { behind: "bg-primary", icon: "text-primary-foreground" },
			destructive: { behind: "bg-destructive", icon: "text-white" },
		},
	},
});
