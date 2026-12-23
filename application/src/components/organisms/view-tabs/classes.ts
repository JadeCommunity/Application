import { tv } from "tailwind-variants/lite";

export const viewTabsClasses = tv({
	slots: {
		base: "min-w-0 flex-1 flex-row items-center",
		strip: "h-7 min-w-0 shrink",
		list: "flex-row gap-1",
		// A line where the strip hides tabs, because the fade shows nothing where a gap between two tabs is under it.
		edge: "bg-tertiary/50 h-4 w-px opacity-0",
		// The empty part of the row, which moves the window. It is a view of its own because the strip takes the pointer.
		space: "h-7 min-w-1 flex-1",
	},
	variants: {
		hides: { true: { edge: "opacity-100" } },
	},
});
