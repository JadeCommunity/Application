import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

export const viewTabClasses = tv({
	slots: {
		base: [
			focusRing,
			// The strip clips what leaves it, so the ring goes inside.
			"focus-visible:-outline-offset-2",
			"group hover:bg-muted/50 selected:bg-muted selected:hover:bg-muted corner-squircle h-7 max-w-40 min-w-0 shrink-0 cursor-default flex-row items-center gap-1.5 rounded-md pr-0.5 pl-2",
		],
		heading: "min-w-0 shrink flex-row gap-1",
		name: "text-muted-foreground group-selected:text-foreground shrink text-[13px]",
		// It tells the tabs of one view apart, so it stays whole beside a name that is cut.
		number: "text-muted-foreground group-selected:text-foreground shrink-0 text-[13px]",
		// Its corners share their center with those of the tab, 2 points around it.
		close:
			"hover:bg-foreground/10 active:bg-foreground/15 corner-squircle h-6 w-6 shrink-0 cursor-default items-center justify-center rounded-[4px]",
	},
});
