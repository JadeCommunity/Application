import { tv } from "tailwind-variants/lite";

import { focusRing } from "../../focus-ring";

export const scrollRegionClasses = tv({
	slots: {
		// What it holds goes on past its edge, so the ring goes inside.
		base: [focusRing, "corner-squircle min-h-0 min-w-0 focus-visible:rounded-lg focus-visible:-outline-offset-2"],
		// It keeps its own size in a region that is smaller.
		content: "shrink-0",
	},
	variants: {
		horizontal: { true: { content: "min-w-full" }, false: {} },
	},
	defaultVariants: { horizontal: false },
});
