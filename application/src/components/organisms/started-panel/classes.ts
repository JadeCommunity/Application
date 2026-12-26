import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

export const startedPanelClasses = tv({
	slots: {
		base: "flex-1",
		// The request that is open stays over the list, so that its answers never show without what they allow.
		asking: "shrink-0 px-3 pt-4",
		list: "flex-1",
		listContent: "gap-5 px-3 pt-4 pb-4",
		// All of the panel on a phone. The costs are at the lower edge of a short one, and at the end of a longer one.
		page: "min-h-full pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]",
		pageEnd: "mt-auto",
		// The room of the header, which the page fades out under.
		header: "absolute inset-x-0 top-0 pt-[env(safe-area-inset-top)]",
		items: "gap-0.5",
		heading: "text-tertiary pointer-coarse:text-footnote px-1 pb-2 text-xs",
		finished: [
			focusRing,
			"group hover:bg-foreground/6 active:bg-foreground/10 corner-squircle h-7 cursor-default flex-row items-center gap-2 rounded-lg px-1",
		],
		finishedLabel: "text-tertiary pointer-coarse:text-footnote text-xs",
		finishedCount: "text-tertiary pointer-coarse:text-footnote flex-1 text-xs tabular-nums",
		costs: "border-border shrink-0 gap-1 border-t px-4 py-3",
		cost: "flex-row items-baseline justify-between gap-3 pointer-coarse:flex-wrap pointer-coarse:gap-y-0",
		costName: "text-muted-foreground pointer-coarse:text-footnote min-w-0 shrink text-xs",
		costTotal: "text-foreground pointer-coarse:text-footnote min-w-0 shrink text-xs font-medium",
		amount: "text-muted-foreground pointer-coarse:text-footnote shrink-0 text-xs tabular-nums",
	},
	variants: {
		/** More that waits follows it in the list, whose heading is over both. */
		isFollowed: { true: { asking: "pb-0", listContent: "pt-0.5" } },
		/** A finger needs 44 points. */
		touch: { true: { finished: "h-auto min-h-11" } },
	},
});

export const startedItemClasses = tv({
	slots: {
		// A part of a segmented list, whose corners follow from its place (D-0148). They cut the fill of the session in it.
		base: "group bg-foreground/7 corner-squircle overflow-hidden rounded-sm first:rounded-t-2xl last:rounded-b-2xl",
		session: [
			focusRing,
			// The items nearly touch, so the ring goes inside. Its corners are the largest that an item has, so none is cut.
			"corner-squircle focus-visible:rounded-2xl focus-visible:-outline-offset-2",
			"group-hover:bg-foreground/4 active:bg-foreground/8 cursor-default flex-row items-start gap-2.5 px-3 py-2",
		],
		mark: "h-[18px] w-3.5 shrink-0 items-center justify-center pointer-coarse:h-5.5",
		markIcon: "text-tertiary",
		texts: "min-w-0 flex-1 gap-0.5 pointer-coarse:gap-0",
		line: "h-[18px] flex-row items-center gap-2 pointer-coarse:h-auto pointer-coarse:items-start",
		title: "text-foreground pointer-coarse:text-body min-w-0 flex-1 text-[13px]",
		doing: "text-muted-foreground pointer-coarse:text-footnote/5.5 min-w-0 flex-1 text-xs",
		size: "text-tertiary shrink-0 flex-row items-center gap-1",
		number: "text-tertiary pointer-coarse:text-footnote/5.5 shrink-0 text-right text-xs tabular-nums",
		// Under the texts, past the mark.
		answer: "mr-3 mb-2 ml-9 self-start",
		request: "border-border border-t",
		stop: "bg-muted absolute top-1.5 right-2",
		whole: "max-w-[320px]",
	},
	variants: {
		/** Its turn ended, and it stays to be opened. */
		isOver: { true: { title: "text-muted-foreground" } },
		showsStop: { true: { number: "opacity-0" } },
		/** It stands alone, so all of its corners are those of an end. */
		isAlone: { true: { base: "corner-squircle rounded-2xl" } },
		/** With large text the title and what the session does have the whole width, and the numbers go under them. */
		isLarge: { true: { line: "flex-wrap gap-y-0", title: "basis-full", doing: "basis-full" } },
		/** A finger needs 44 points, which one line has with this around it. */
		touch: { true: { session: "py-[11px]", stop: "top-2.5" } },
	},
});
