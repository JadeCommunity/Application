import { tv } from "tailwind-variants/lite";

export const sessionOptionClasses = tv({
	slots: {
		base: "min-w-0 flex-1 flex-row items-center gap-3",
		name: "min-w-0 flex-1 flex-row items-baseline gap-2",
		title: "text-foreground min-w-0 shrink truncate text-[13px]",
		project: "text-tertiary max-w-40 shrink-0 truncate text-xs",
		mark: "bg-attention -mr-1 h-2 w-2 shrink-0 rounded-full",
		state: "text-muted-foreground shrink-0 text-xs tabular-nums",
	},
});
