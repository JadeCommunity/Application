import { tv } from "tailwind-variants/lite";

export const contextSheetClasses = tv({
	slots: {
		base: "flex-1",
		group: "gap-2",
		note: "text-muted-foreground text-footnote px-4",
		mark: "corner-squircle size-3 shrink-0 rounded-[3px]",
	},
});
