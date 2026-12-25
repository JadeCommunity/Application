import { tv } from "tailwind-variants/lite";

import { focusRing } from "../../focus-ring";

export const pathClasses = tv({
	slots: {
		base: "min-w-0 flex-row items-center gap-2",
		// The title says more than its parent, so it gets at least the other half of the room.
		parent: "text-muted-foreground max-w-[50%] shrink text-[13px]",
		// Its padding hangs outside of the texts, so that the path stands where one without a button does.
		parentButton: [
			focusRing,
			"group hover:bg-foreground/8 active:bg-foreground/12 corner-squircle -mx-1.5 h-7 max-w-[50%] shrink cursor-default flex-row items-center rounded-lg px-1.5",
		],
		parentText: "text-muted-foreground group-hover:text-foreground min-w-0 shrink text-[13px]",
		separator: "text-tertiary shrink-0 text-[13px]",
		title: "text-foreground shrink text-[13px] font-medium",
		whole: "max-w-[360px]",
	},
});
