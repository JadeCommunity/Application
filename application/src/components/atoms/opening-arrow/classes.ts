import { tv } from "tailwind-variants/lite";

export const openingArrowClasses = tv({
	slots: {
		base: "shrink-0 motion-safe:transition-transform motion-safe:duration-150",
		// Weaker than the title of the line, and still 3 to 1 on its surface.
		icon: "text-tertiary/75 group-hover:text-foreground group-focus-visible:text-foreground",
	},
	variants: {
		isOpen: { true: { base: "rotate-90" } },
	},
});
