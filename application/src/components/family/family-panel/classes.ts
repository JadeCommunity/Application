import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

export const familyPanelClasses = tv({
	slots: {
		base: "flex-1",
		list: "flex-1",
		listContent: "gap-5 px-3 pt-4 pb-4",
		group: "",
		items: "gap-0.5",
		heading: "text-tertiary px-1 pb-2 text-xs",
		// A part of a segmented list, whose corners follow from its place (D-0148).
		item: "group bg-foreground/7 corner-squircle rounded-sm first:rounded-t-2xl last:rounded-b-2xl",
		session: [
			focusRing,
			// The items nearly touch, so the ring goes inside.
			"focus-visible:-outline-offset-2",
			"group-hover:bg-foreground/4 active:bg-foreground/8 corner-squircle cursor-default flex-row items-start gap-2.5 rounded-[inherit] px-3 py-2",
		],
		mark: "h-[18px] justify-center",
		texts: "min-w-0 flex-1 gap-0.5",
		line: "h-[18px] flex-row items-center gap-2",
		title: "text-foreground min-w-0 flex-1 text-[13px]",
		doing: "text-muted-foreground min-w-0 flex-1 text-xs",
		number: "text-tertiary shrink-0 text-right text-xs tabular-nums",
		answer: "mr-3 mb-2 ml-[35px] self-start",
		request: "border-border border-t",
		stop: "bg-muted absolute top-1.5 right-2",
		finished: [
			focusRing,
			"group hover:bg-foreground/6 active:bg-foreground/10 corner-squircle h-7 cursor-default flex-row items-center gap-2 rounded-lg px-1",
		],
		finishedLabel: "text-tertiary text-xs",
		finishedCount: "text-tertiary flex-1 text-xs tabular-nums",
		costs: "border-border gap-1 border-t px-4 py-3",
		cost: "flex-row items-baseline justify-between gap-3",
		costName: "text-muted-foreground min-w-0 shrink text-xs",
		costTotal: "text-foreground min-w-0 shrink text-xs font-medium",
		amount: "text-muted-foreground shrink-0 text-xs tabular-nums",
		none: "text-muted-foreground m-auto max-w-64 p-6 text-center text-[13px]",
		// One of them in the place of the list.
		besideHeader: "border-border flex-row items-center gap-1 border-b px-2 pb-2",
		// The surface of a conversation, which its composer hides the end of the transcript with.
		beside: "bg-background flex-1",
		besideTitle: "text-foreground min-w-0 flex-1 text-[13px] font-medium",
		whole: "max-w-[320px]",
	},
	variants: {
		rests: { true: { title: "text-muted-foreground" } },
		showsStop: { true: { number: "opacity-0" } },
	},
});
