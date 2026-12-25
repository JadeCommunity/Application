import { tv } from "tailwind-variants/lite";

export const stepDetailsClasses = tv({
	slots: {
		box: "border-border bg-card corner-squircle overflow-hidden rounded-lg border",
		// It has no box, so that it does not look like the output under it.
		title: "py-1",
		titleText: "text-foreground font-mono text-xs/5",
		output: "max-h-80",
		outputContent: "px-3 py-2",
		// A list has no height of its own.
		longOutput: "h-80",
		longOutputContent: "px-3 py-2",
		outputText: "text-muted-foreground font-mono text-xs/5",
		thinking: "text-muted-foreground text-[13px]/5",
		path: "text-muted-foreground text-xs",
		changes: "max-h-96",
	},
});
