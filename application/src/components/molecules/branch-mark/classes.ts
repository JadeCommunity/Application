import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

export const branchMarkClasses = tv({
	slots: {
		base: [
			focusRing,
			"hover:bg-foreground/8 active:bg-foreground/14 corner-squircle h-7 max-w-52 min-w-7 shrink cursor-default flex-row items-center justify-center gap-1.5 rounded-lg px-1.5",
		],
		icon: "text-muted-foreground shrink-0",
		name: "text-muted-foreground min-w-0 shrink text-xs",
		whole: "max-w-[320px]",
	},
});
