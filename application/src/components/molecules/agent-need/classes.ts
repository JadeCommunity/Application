import { tv } from "tailwind-variants/lite";

export const agentNeedClasses = tv({
	slots: {
		base: "gap-1",
		state: "text-foreground text-xs/4",
		hint: "text-muted-foreground text-xs/4",
		code: "bg-foreground/6 text-foreground font-mono text-[11px]",
	},
});
