import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";

export const emptyStateClasses = tv({
	slots: {
		actions: "flex-row flex-wrap gap-2",
		title: "text-foreground font-medium",
		text: "text-muted-foreground",

		// The first row: the place, the mark and the lines of what will stand there.
		row: "flex-row items-start gap-2.5",
		rowMark: "w-3.5 shrink-0 items-center justify-center",
		rowTexts: "min-w-0 flex-1 gap-0.5",
		rowActions: "pt-2",

		// The rail: the steps under each other, with a line through their marks.
		steps: "w-full",
		step: "flex-row items-start gap-2.5",
		stepMark: "w-3.5 shrink-0 items-center justify-center",
		stepLine: "bg-foreground/15 absolute left-[6.5px] w-px",
		stepLabel: "text-muted-foreground min-w-0 flex-1",
		stepLater: "text-tertiary min-w-0 flex-1",
		dot: "bg-tertiary/60 h-1.5 w-1.5 rounded-full",
		ring: "border-tertiary/70 h-3 w-3 rounded-full border-2",
		stepTexts: "min-w-0 flex-1 gap-0.5 pb-4",

		// The centre.
		centre: "items-center gap-4",
		centreIcon: "text-tertiary",
		centreTexts: "max-w-[340px] items-center gap-1",
		centreTitle: "text-center",
		centreText: "text-center",
	},
	variants: {
		place: {
			page: { row: [conversationWidth, "self-center px-6 pt-10"], steps: "max-w-[380px]", centre: "" },
			list: { row: "px-2 pt-6", steps: "px-2 pt-6", centre: "px-4 pt-16" },
			section: { row: "px-4 py-3", steps: "px-4 py-3", centre: "py-10" },
		},
		touch: {
			true: {
				title: "text-[17px]/6",
				text: "text-[15px]/5",
				stepLabel: "text-[15px]/6",
				stepLater: "text-[15px]/6",
				rowMark: "h-6",
				stepMark: "h-6",
			},
			false: {
				title: "text-[13px]/5",
				text: "text-[13px]/5",
				stepLabel: "text-[13px]/5",
				stepLater: "text-[13px]/5",
				rowMark: "h-5",
				stepMark: "h-5",
			},
		},
	},
});

/** The page around a state that stands alone in it. */
export const emptyPageClasses = tv({
	slots: { base: "flex-1", content: "min-h-full px-6 py-8" },
	variants: { isInMiddle: { true: { content: "items-center justify-center" }, false: { content: "" } } },
});
