import { tv } from "tailwind-variants/lite";

export const sessionRowClasses = tv({
	slots: {
		base: "hover:bg-muted/50 gap-1 rounded-lg px-2 py-2",
		heading: "h-4 flex-row items-center gap-2",
		project: "text-muted-foreground min-w-0 flex-1 truncate text-xs",
		waiting: "bg-attention h-2 w-2 shrink-0 rounded-full",
		working: "border-muted-foreground/30 border-t-primary h-3 w-3 shrink-0 animate-spin rounded-full border-2",
		age: "text-tertiary text-xs tabular-nums",
		title: "text-foreground truncate text-[13px]",
		details: "flex-row items-center gap-2",
		host: "text-tertiary min-w-0 flex-1 truncate text-xs",
		added: "text-positive text-xs tabular-nums",
		removed: "text-negative text-xs tabular-nums",
	},
	variants: {
		selected: { true: { base: "bg-muted hover:bg-muted" } },
	},
});
