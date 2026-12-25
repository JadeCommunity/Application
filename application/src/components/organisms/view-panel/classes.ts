import { focusRing } from "@jade/components/focus-ring";
import { pointedRow } from "@jade/components/list-row";
import { tv } from "tailwind-variants/lite";

export const viewPanelClasses = tv({
	slots: {
		base: "flex-1",
		view: "flex-1",
		message: "flex-1 items-center justify-center p-6",
		messageText: "text-muted-foreground max-w-64 text-center text-[13px]",
		choices: "w-full max-w-64 pt-4",
		choice: [
			focusRing,
			// The choices touch, so the ring goes inside.
			"focus-visible:-outline-offset-2",
			pointedRow,
			"corner-squircle h-8 flex-row items-center gap-2 rounded-md px-2",
		],
		choiceTitle: "text-foreground min-w-0 shrink truncate text-[13px]",
	},
	variants: {
		shown: { false: { base: "hidden" } },
		inFront: { false: { view: "hidden" } },
	},
});
