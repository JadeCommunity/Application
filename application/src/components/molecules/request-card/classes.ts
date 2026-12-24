import { tv } from "tailwind-variants/lite";

export const requestCardClasses = tv({
	slots: {
		// The texts start near where that of the composer does.
		base: "shrink-0 cursor-default gap-3 px-4 pt-3.5 pb-4",
		heading: "shrink-0 gap-1",
		titleLine: "flex-row items-start gap-2",
		dot: "bg-attention mt-1.5 h-2 w-2 shrink-0 rounded-full",
		title: "text-foreground min-w-0 flex-1 text-sm/5 font-medium",
		position: "text-muted-foreground shrink-0 text-xs/5 tabular-nums",
		// Under the title, past the dot.
		detail: "text-muted-foreground pl-4 text-[13px]/5",
		// As high as the line of the title, with the button reaching over its padding.
		dismiss: "-my-1 -mr-1.5",
		note: "shrink-0 flex-row items-start gap-2",
		noteIcon: "text-tertiary mt-0.5 shrink-0",
		failureIcon: "text-attention mt-0.5 shrink-0",
		noteText: "text-muted-foreground min-w-0 flex-1 text-[13px]/5",
		failureText: "text-foreground min-w-0 flex-1 text-[13px]/5",
		command: "bg-card corner-squircle min-h-0 shrink rounded-lg",
		commandContent: "px-3 py-2",
		commandText: "text-foreground font-mono text-xs/5",
		answers: "shrink-0 flex-row flex-wrap gap-2",
		options: "min-h-0 shrink",
		// The corners share their center with those of the button inside: its 8 points, the padding and the border.
		answer: "bg-card corner-squircle shrink-0 flex-row items-end gap-2 rounded-[13px] p-1 pl-3",
		// The mark with which a field follows its caret reaches past the item, and would give the list more to scroll.
		ownAnswer: "overflow-hidden",
		// In the column of the checkboxes, on the line of the title.
		ownAnswerIcon: "text-muted-foreground shrink-0",
		answerInput: "placeholder:text-muted-foreground min-w-0 flex-1 py-1 text-[13px]/5",
	},
	variants: {
		multiline: { true: { answerInput: "max-h-[108px]" } },
	},
});
