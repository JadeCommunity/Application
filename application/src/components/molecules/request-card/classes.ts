import { tv } from "tailwind-variants/lite";

export const requestCardClasses = tv({
	slots: {
		// The texts start near where that of the composer does. index.tsx repeats the space at both ends and between the parts.
		base: "shrink-0 cursor-default gap-3 px-4 pt-3.5 pb-4",
		titleLine: "shrink-0 flex-row items-start gap-2",
		// As high as the first line of the title.
		dotPlace: "h-5 shrink-0 justify-center",
		dot: "bg-attention h-2 w-2 rounded-full",
		titleColumn: "min-w-0 flex-1",
		// What stands at the end of the first line of the title.
		ends: "shrink-0 flex-row items-center gap-2",
		title: "text-foreground pointer-coarse:text-body/5.5 shrink-0 text-sm/5 font-medium",
		titleMeasure: "absolute inset-x-0 top-0 h-0 overflow-hidden opacity-0",
		wholeTitle: "text-foreground pointer-coarse:text-body/5.5 pl-4 text-sm/5",
		// Under what the person allows, with a line that says whose words they are.
		wholeDetail: "gap-1",
		wholeDetailText: "text-muted-foreground pointer-coarse:text-subheadline text-[13px]/5",
		position: "text-muted-foreground pointer-coarse:text-footnote/5.5 shrink-0 text-xs/5 tabular-nums",
		// Under the title, past the dot.
		detail: "text-muted-foreground pointer-coarse:text-subheadline pl-4 text-[13px]/5",
		// As high as the line of the title, with the button reaching over its padding.
		dismiss: "-my-1 -mr-1.5",
		note: "shrink-0 flex-row items-start gap-2",
		noteIcon: "text-tertiary mt-0.5 shrink-0",
		failureIcon: "text-attention mt-0.5 shrink-0",
		noteText: "text-muted-foreground pointer-coarse:text-subheadline min-w-0 flex-1 text-[13px]/5",
		failureText: "text-foreground pointer-coarse:text-subheadline min-w-0 flex-1 text-[13px]/5",
		body: "shrink",
		bodyContent: "gap-3",
		// A line under what shows, with a part of the space over it.
		more: "-mt-2 h-4 shrink-0 flex-row items-center gap-1.5 pointer-coarse:h-auto pointer-coarse:min-h-4",
		moreIcon: "text-attention shrink-0",
		moreText: "text-foreground pointer-coarse:text-footnote/4 min-w-0 shrink text-xs/4",
		command: "bg-card corner-squircle rounded-lg px-3 py-2",
		commandText: "text-foreground pointer-coarse:text-footnote/5 font-mono text-xs/5",
		// The agent can write the same signs, but not in this look.
		mark: "bg-attention/20",
		part: "gap-2",
		plan: "text-foreground pointer-coarse:text-subheadline text-[13px]/5",
		code: "pointer-coarse:text-footnote/5 text-xs/5",
		foot: "shrink-0",
		send: "self-start",
		answersLine: "flex-row items-start gap-2",
		// The regions would cut the rings of the answers at their edges.
		answersRegion: "-m-1 min-w-0 shrink",
		rejectionRegion: "-m-1 max-w-1/2 shrink-0",
		answers: "flex-row flex-wrap gap-2 p-1",
		// The rows of a phone. More space than between two of a kind keeps "Allow" apart from what allows for good.
		answerRows: "gap-3 p-1",
		answerPair: "flex-row gap-3",
		pairedAnswer: "min-w-0 shrink grow basis-0",
		// It has no look, so nothing in the card changes as it goes.
		cover: "absolute inset-0",
		// The corners share their center with those of the button inside: its 8 points, the padding and the border.
		answer: "bg-card corner-squircle shrink-0 flex-row items-end gap-2 rounded-[13px] p-1 pl-3",
		// The mark with which a field follows its caret reaches past the item, and would give the list more to scroll.
		ownAnswer: "overflow-hidden",
		// In the column of the checkboxes, on the line of the title.
		ownAnswerIcon: "text-muted-foreground shrink-0",
		answerInput: "placeholder:text-muted-foreground pointer-coarse:text-subheadline min-w-0 flex-1 py-1 text-[13px]/5",
	},
	variants: {
		/** The most lines of an answer that show at once. */
		lines: { two: { answerInput: "max-h-12" }, five: { answerInput: "max-h-[108px]" } },
	},
});
