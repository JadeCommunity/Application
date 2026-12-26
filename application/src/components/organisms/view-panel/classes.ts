import { focusRing } from "@jade/components/focus-ring";
import { pointedRow } from "@jade/components/list-row";
import { tv } from "tailwind-variants/lite";

export const viewPanelClasses = tv({
	slots: {
		base: "flex-1",
		view: "flex-1",
		choices: "w-full max-w-64",
		choice: [
			focusRing,
			// The choices touch, so the ring goes inside.
			"focus-visible:-outline-offset-2",
			pointedRow,
			"corner-squircle min-h-8 flex-row items-center gap-2 rounded-md px-2 py-1.5",
		],
		choiceTitle: "text-foreground min-w-0 shrink text-[13px]/5",
	},
	variants: {
		shown: { false: { base: "hidden" } },
		inFront: { false: { view: "hidden" } },
	},
});
