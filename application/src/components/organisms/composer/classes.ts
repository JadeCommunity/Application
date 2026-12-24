import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";

export const attachmentClasses = tv({
	slots: {
		// Narrower than the field by the radius of its corners, so that the card meets the straight part of its edge.
		base: "mx-[21px] shrink-0 overflow-hidden",
		surface: "border-border bg-muted corner-squircle absolute inset-0 rounded-t-2xl border-x border-t",
		card: "shrink-0",
	},
});

export const composerClasses = tv({
	slots: {
		base: ["@container/composer", conversationWidth],
		// The corners share their center with those of the button inside: its 8 points, the padding and the border.
		field: "corner-squircle w-full gap-3 rounded-[21px] p-3",
		prompt: "placeholder:text-muted-foreground py-1 pl-1 text-sm/5",
		send: "self-end",
		// The controls are outside of the edge of the field (D-0142), with their texts where that of the field starts.
		foot: "mt-1 h-7 flex-row items-center justify-between gap-2 px-2",
		// The project of a session that started says something and opens nothing. It keeps the room of its mark.
		project: "h-7 min-w-8 shrink-[5] flex-row items-center gap-1.5 px-2",
		projectName: "text-muted-foreground min-w-0 shrink truncate text-[13px] @max-[340px]/composer:hidden",
		choices: "ml-auto min-w-0 shrink flex-row items-center gap-2",
	},
	variants: {
		surface: {
			card: { field: "bg-card" },
			// The fill keeps every text at 4.5 to 1 over a transcript that is all white in dark or all black in light, measured in
			// the pixels of the window. The blur is for the systems of Apple before their version 26, which have no glass.
			glass: { field: "bg-card/50 glass backdrop-blur-xl" },
			// A plain blur takes no color of its own, so more of the fill has to hide what passes behind.
			frosted: { field: "bg-card/80 backdrop-blur-xl" },
		},
		wholeDraft: {
			// The button is under the text, so whoever presses it had all of that on the screen (D-0129).
			true: {},
			false: { field: "flex-row items-end", prompt: "min-w-0 flex-1" },
		},
		/** The most lines of the draft that show at once. */
		lines: {
			all: {},
			// The transcript keeps most of a small window.
			ten: { prompt: "max-h-[208px]" },
			// The card on the field and its answers fit in the smallest window too.
			seven: { prompt: "max-h-[148px]" },
		},
	},
	defaultVariants: { surface: "card", wholeDraft: false, lines: "ten" },
});
