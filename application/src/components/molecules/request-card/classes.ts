import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

export const requestCardClasses = tv({
	slots: {
		// The texts start near where that of the composer does. index.tsx repeats the space at both ends and between the parts.
		base: "shrink-0 cursor-default gap-3 px-4 pt-3.5 pb-4",
		// Which session asks. It belongs to the title under it, and its padding hangs outside of the texts.
		asker: [
			focusRing,
			"group hover:bg-foreground/8 active:bg-foreground/12 corner-squircle -mx-2 -my-1.5 h-7 shrink-0 cursor-default flex-row items-center gap-1.5 self-start rounded-lg px-2",
		],
		askerTitle: "text-muted-foreground min-w-0 shrink text-xs",
		titleLine: "shrink-0 flex-row items-start gap-2",
		dot: "bg-attention mt-1.5 h-2 w-2 shrink-0 rounded-full",
		title: "text-foreground min-w-0 flex-1 text-sm/5 font-medium",
		wholeTitle: "text-foreground pl-4 text-sm/5",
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
		body: "shrink",
		bodyContent: "gap-3",
		command: "bg-card corner-squircle rounded-lg px-3 py-2",
		commandText: "text-foreground font-mono text-xs/5",
		part: "gap-2",
		plan: "text-foreground text-[13px]/5",
		code: "text-xs/5",
		foot: "shrink-0",
		send: "self-start",
		// The region would cut the rings of the answers at its edges.
		answersRegion: "-m-1",
		answers: "flex-row flex-wrap gap-2 p-1",
		// The lines of a long answer start at the same place.
		answerButton: "items-start",
		// It has no look, so nothing in the card changes as it goes.
		cover: "absolute inset-0",
		// The corners share their center with those of the button inside: its 8 points, the padding and the border.
		answer: "bg-card corner-squircle shrink-0 flex-row items-end gap-2 rounded-[13px] p-1 pl-3",
		// The mark with which a field follows its caret reaches past the item, and would give the list more to scroll.
		ownAnswer: "overflow-hidden",
		// In the column of the checkboxes, on the line of the title.
		ownAnswerIcon: "text-muted-foreground shrink-0",
		answerInput: "placeholder:text-muted-foreground min-w-0 flex-1 py-1 text-[13px]/5",
	},
	variants: {
		/** The title keeps its line from the body in the lowest window. All of a longer one is in the body. */
		low: { true: { title: "line-clamp-2" }, false: { title: "line-clamp-5" } },
		multiline: { true: { answerInput: "max-h-[108px]" } },
	},
	defaultVariants: { low: false },
});
