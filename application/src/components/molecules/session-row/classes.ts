import { tv } from "tailwind-variants/lite";

import { rowCorners } from "../../row-look";

export const sessionRowClasses = tv({
	slots: {
		// On a phone a row goes to the edges of the screen as a finger moves it, over the 8 points beside the list.
		swiped: "-mx-2",
		// The ground of the list, over the color of the button behind the row.
		ground: "bg-background px-2",
		// The same under the row alone, which the menu of iOS lifts.
		lifted: [rowCorners, "bg-background"],
		paused: "shrink-0 self-center",
		pausedIcon: "text-attention",
		settling: "text-tertiary shrink-0",
		// The dot ends where the other marks do, and its ring goes past that.
		waitingRing: "-m-0.5 shrink-0 rounded-full",
	},
	variants: {
		// The mint of the open row leaves the mark less than 3 to 1 in the light appearance (WCAG 1.4.11), so the mark has the
		// color of the sidebar around it there.
		selected: { true: { waitingRing: "bg-sidebar" } },
	},
});
