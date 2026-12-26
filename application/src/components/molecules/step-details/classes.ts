import { tv } from "tailwind-variants/lite";

export const stepDetailsClasses = tv({
	slots: {
		box: "border-border bg-card corner-squircle overflow-hidden rounded-lg border",
		// It has no box, so that it does not look like the output under it.
		title: "py-1",
		titleText: "text-foreground pointer-coarse:text-footnote/5 font-mono text-xs/5",
		// It has no box, as the title. The ring of the keyboard keeps clear of the text.
		command: "-mx-2",
		commandContent: "px-2 py-1",
		commandText: "text-foreground pointer-coarse:text-footnote/5 font-mono text-xs/5",
		words: "text-muted-foreground pointer-coarse:text-subheadline text-[13px]/5",
		output: "max-h-80",
		outputContent: "px-3 py-2",
		// A list has no height of its own.
		longOutput: "h-80",
		longOutputContent: "px-3 py-2",
		outputText: "text-muted-foreground pointer-coarse:text-footnote/5 font-mono text-xs/5",
		thinking: "text-muted-foreground pointer-coarse:text-subheadline text-[13px]/5",
		open: "self-start",
		path: "text-muted-foreground pointer-coarse:text-footnote text-xs",
		// About a line, so that the last one that shows is still read.
		fade: "from-card to-card/0 absolute inset-x-0 bottom-0 h-5 bg-linear-to-t",
		// Wide enough for the text to stay on one line.
		measure: "absolute w-[4000px] items-start opacity-0",
		measured: "font-mono",
		ring: "corner-squircle outline-primary absolute inset-0 rounded-[7px] outline-2 -outline-offset-2",
	},
});
