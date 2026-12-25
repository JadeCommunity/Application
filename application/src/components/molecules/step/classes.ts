import { tv } from "tailwind-variants/lite";

import { openingLine } from "../../opening-line";

export const stepClasses = tv({
	slots: {
		base: "",
		// Its icon stands under the first letter of an answer, so the padding hangs outside of the column.
		line: "-mx-2 h-7 cursor-default flex-row items-center gap-2 px-2",
		icon: "text-tertiary shrink-0",
		title: "text-muted-foreground min-w-0 shrink text-[13px]",
		added: "text-positive shrink-0 text-xs tabular-nums",
		removed: "text-negative shrink-0 text-xs tabular-nums",
		state: "text-tertiary shrink-0 text-xs",
		// Under the title, past the icon.
		details: "gap-2 pt-1 pb-2 pl-[22px]",
		whole: "max-w-[480px]",
	},
	variants: {
		/** What the agent does now stands out from what it did. */
		isRunning: { true: { icon: "text-foreground", title: "text-foreground" } },
		hasFailed: { true: { state: "text-negative" } },
		/** The room of a line that may go to another step in a moment. */
		isWaiting: { true: { base: "invisible" } },
		/** A line that has nothing to open is a text. */
		opens: { true: { line: openingLine } },
	},
});
