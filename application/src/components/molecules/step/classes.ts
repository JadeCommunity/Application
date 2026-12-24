import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

export const stepClasses = tv({
	slots: {
		base: "",
		// Its icon stands under the first letter of an answer, so the padding hangs outside of the column.
		line: [
			focusRing,
			"group hover:bg-muted/60 active:bg-muted corner-squircle -mx-2 h-7 cursor-default flex-row items-center gap-2 rounded-lg px-2",
		],
		icon: "text-tertiary shrink-0",
		title: "text-muted-foreground min-w-0 shrink text-[13px]",
		added: "text-positive shrink-0 text-xs tabular-nums",
		removed: "text-negative shrink-0 text-xs tabular-nums",
		state: "text-tertiary shrink-0 text-xs",
		chevron:
			"text-tertiary shrink-0 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 motion-safe:transition-transform motion-safe:duration-150",
		// Under the title, past the icon.
		details: "gap-2 pt-1 pb-2 pl-[22px]",
		whole: "max-w-[480px]",
	},
	variants: {
		/** What the agent does now stands out from what it did. */
		isRunning: { true: { icon: "text-foreground", title: "text-foreground" } },
		hasFailed: { true: { state: "text-negative" } },
		isOpen: { true: { chevron: "rotate-90 opacity-100" } },
	},
});
