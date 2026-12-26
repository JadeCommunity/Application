import { tv } from "tailwind-variants/lite";

export const modelButtonClasses = tv({
	slots: {
		effort: "min-h-11 flex-row items-center gap-3 pl-4",
		texts: "min-w-0 flex-1 gap-0.5",
		title: "text-foreground text-body",
		agent: "gap-2",
		heading: "flex-row items-center gap-2 px-4",
		name: "text-muted-foreground text-subheadline",
		need: "px-4",
		refresh: "self-start",
	},
});
