import { tv } from "tailwind-variants/lite";

export const stateMarkClasses = tv({
	slots: {
		base: "h-3.5 w-3.5 shrink-0 items-center justify-center",
		waiting: "bg-attention h-2 w-2 rounded-full",
		// The ring of the session list. With less motion a closed ring stands still, since an arc that stands still looks
		// stuck.
		working:
			"border-muted-foreground/30 border-t-primary motion-reduce:border-primary h-3 w-3 animate-spin rounded-full border-2 motion-reduce:animate-none",
		// The same ring at rest, without the mint of what is alive.
		resting: "border-tertiary/70 h-3 w-3 rounded-full border-2 border-dashed",
		icon: "text-tertiary",
	},
});
