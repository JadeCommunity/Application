import { tv } from "tailwind-variants/lite";

export const hostProblemClasses = tv({
	slots: {
		base: "flex-1",
		content: "min-h-full items-center justify-center px-6 py-8",
		column: "w-full max-w-[440px] gap-4",
		texts: "gap-1",
		title: "text-foreground text-sm font-medium",
		reason: "text-muted-foreground text-[13px]",
		logFile: "text-tertiary pt-1 font-mono text-xs",
		buttons: "flex-row flex-wrap gap-2",
	},
});
