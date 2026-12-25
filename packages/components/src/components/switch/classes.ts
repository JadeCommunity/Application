import { tv } from "tailwind-variants/lite";

import { outerFocusRing } from "../../focus-ring";

export const switchClasses = tv({
	slots: {
		base: "group shrink-0 cursor-default rounded-full",
		ring: [outerFocusRing, "pointer-events-none absolute inset-0 rounded-full"],
		track: "bg-tertiary checked:bg-primary rounded-full p-0.5",
		thumb: "bg-background rounded-full motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out",
	},
	variants: {
		touch: {
			true: { track: "w-13", thumb: "size-7 checked:translate-x-5" },
			false: { track: "w-9", thumb: "size-4 checked:translate-x-4" },
		},
	},
});
