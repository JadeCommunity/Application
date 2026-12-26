import { tv } from "tailwind-variants/lite";

export const viewSheetClasses = tv({
	slots: {
		base: "bg-background flex-1",
		end: "flex-row items-center gap-2",
		// As the mark of a session that waits in the list.
		waiting: "bg-attention h-2 w-2 rounded-full",
		arrow: "text-tertiary",
	},
});
