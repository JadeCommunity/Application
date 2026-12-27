import { tv } from "tailwind-variants/lite";

export const agentSheetClasses = tv({
	slots: {
		sheet: "bg-background flex-1",
		page: "min-h-0 flex-1",

		tabs: "shrink-0 flex-row items-center gap-1 px-4 pb-1",
		tab: "checked:bg-foreground/14 corner-squircle active:bg-foreground/8 size-11 items-center justify-center rounded-xl",
		tabName: "text-muted-foreground text-subheadline ml-auto min-w-0 shrink truncate",

		list: "min-h-0 flex-1",
		listInside: "px-4 pb-4",
		lines: "gap-0.5",
		// The corners are those of a segmented list, with which every sheet of a phone is made.
		line: [
			"group bg-foreground/7 active:bg-foreground/11 checked:bg-primary/12 corner-squircle min-h-13 flex-row items-center gap-2.5 rounded-sm px-4 py-2",
			"corner-squircle first:rounded-t-2xl last:rounded-b-2xl checked:rounded-2xl",
		],
		lineName: "text-foreground text-body min-w-0 shrink",
		// At the end, as in every choice of a phone. It keeps its room, so that the bars stay as another line is taken.
		check: "text-primary w-5 shrink-0 opacity-0 group-checked:opacity-100",
		word: "text-subheadline ml-auto shrink-0 pl-2 text-right",
		empty: "text-muted-foreground text-subheadline px-4 py-2",
		need: "px-4 py-3",
		refresh: "mx-4 self-start",

		// It stays under the list, so that the thumb of a hand reaches the slider however many models there are.
		foot: "border-border bg-background shrink-0 border-t px-4 pt-3 pb-3",
		footTitle: "flex-row items-center gap-2",
		footModel: "text-muted-foreground text-subheadline min-w-0 shrink truncate",
		footLevel: "text-foreground text-subheadline ml-auto shrink-0 font-medium",
		names: "h-4.5",
		name: "text-muted-foreground text-footnote absolute top-0 whitespace-nowrap",
		without: "text-muted-foreground text-subheadline min-h-15 pt-2",
		mode: "bg-foreground/7 active:bg-foreground/11 corner-squircle mt-3 min-h-13 flex-row items-center gap-2.5 rounded-2xl px-4 py-2",
		modeIcon: "text-muted-foreground shrink-0",
		modeTexts: "min-w-0 flex-1",
		modeName: "text-foreground text-body",
		modeSentence: "text-muted-foreground text-footnote",
		chevron: "text-tertiary shrink-0",

		warning: "flex-row items-start gap-1.5",
		warningIcon: "text-attention mt-0.5 shrink-0",
		warningText: "text-foreground text-subheadline min-w-0 flex-1",
	},
	variants: {
		isSliding: { true: { word: "text-foreground font-medium" }, false: { word: "text-muted-foreground" } },
		unrestricted: { true: { mode: "bg-attention/20", modeIcon: "text-attention", modeSentence: "text-foreground" } },
		isTaken: { true: { name: "text-foreground font-medium" } },
		isHidden: { true: { name: "opacity-0" } },
	},
});
