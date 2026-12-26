import { tv } from "tailwind-variants/lite";

import { focusRing } from "../../focus-ring";
import { listRow } from "../../list-row";
import { pressScale } from "../../press-scale";

export const breadcrumbClasses = tv({
	slots: {
		base: "min-w-0 flex-row items-center gap-2",
		parts: "min-w-0 flex-1 flex-row items-center gap-2",
		// The title says more than what is before it, so that gives way first.
		part: "min-w-0 shrink-[2]",
		partTitle: "text-muted-foreground text-[13px]",
		separator: "text-tertiary shrink-0 text-[13px]",
		current: "min-w-0 shrink",
		currentTitle: "text-foreground text-[13px] font-medium",
		whole: "max-w-[360px]",
		// The button takes the gaps beside it, so that its dots stand as far from a slash as a text does.
		more: "-mx-1.5",
		// Its corners share their center with those of the items: their 6 points, the padding and the border.
		popup:
			"border-border bg-card corner-squircle max-w-72 min-w-40 rounded-[11px] border p-1 shadow-md transition-opacity duration-100 ease-out",
		popupEnding: "opacity-0",
		item: [listRow, "corner-squircle min-h-7 rounded-md px-2 py-1"],
		itemTitle: "text-foreground group-disabled:text-muted-foreground min-w-0 shrink text-[13px]/5",
	},
	variants: {
		pressable: {
			true: {
				// The fill reaches into the gaps, so that the text stays where that of a part without one would be.
				part: [
					focusRing,
					pressScale,
					"group hover:bg-muted active:bg-tertiary/25 corner-squircle -mx-1.5 h-7 cursor-default justify-center rounded-md px-1.5",
					// What is around a header clips, where NSH draws a ring inside. Here it is inside everywhere.
					"focus-visible:-outline-offset-2",
				],
				partTitle: "group-hover:text-foreground",
			},
		},
		isShort: { true: { part: "shrink-0", current: "shrink-0" } },
	},
});
