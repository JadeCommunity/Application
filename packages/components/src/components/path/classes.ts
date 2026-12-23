import { tv } from "tailwind-variants/lite";

export const pathClasses = tv({
	slots: {
		base: "min-w-0 flex-row items-center gap-2",
		// The title says more than its parent, so it gets at least the other half of the room.
		parent: "text-muted-foreground max-w-[50%] shrink text-[13px]",
		separator: "text-tertiary shrink-0 text-[13px]",
		title: "text-foreground shrink text-[13px] font-medium",
		whole: "max-w-[360px]",
	},
});
