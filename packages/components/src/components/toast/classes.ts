import { tv } from "tailwind-variants/lite";

export const toastClasses = tv({
	slots: {
		place: "top-16 right-4 w-80",
		base: "border-border bg-card corner-squircle flex-row items-start gap-2 rounded-xl border p-3 shadow-md transition-opacity duration-150 ease-out",
		starting: "opacity-0",
		text: "text-foreground min-w-0 flex-1 py-1 text-[13px]",
	},
});
