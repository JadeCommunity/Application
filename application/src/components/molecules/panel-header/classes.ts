import { tv } from "tailwind-variants/lite";

export const panelHeaderClasses = tv({
	slots: {
		base: "border-border border-b",
		// The title bar of a window is as high as twice the middle of the header, which reaches past the header, so the row
		// stays at the top of it.
		bar: "flex-row items-start",
		row: "min-w-0 flex-1 flex-row items-center gap-2 px-2",
	},
});
