import { outerFocusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

export const levelSliderClasses = tv({
	slots: {
		base: "gap-1",
		// It is higher than the rail in it, for the pointer.
		track: "group h-6 cursor-default justify-center",
		rail: [outerFocusRing, "bg-foreground/8 corner-squircle h-[18px] overflow-hidden rounded-md"],
		// It is as long as the track, and comes out of its start as far as the thumb.
		fill: "bg-primary corner-squircle absolute inset-0 rounded-md",
		stop: "absolute top-[7px] -ml-0.5 size-1 rounded-full",
		thumb:
			"border-border bg-background dark:bg-foreground corner-squircle absolute top-0.5 -left-[7px] size-3.5 rounded-[4px] border shadow-sm",
		names: "h-4",
		name: "text-muted-foreground absolute top-0 text-[11px]/4 whitespace-nowrap",
	},
	variants: {
		// Under a finger or the pointer it follows at once, and goes to its stop with a motion.
		isHeld: {
			false: {
				fill: "motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out",
				thumb: "motion-safe:transition-transform motion-safe:duration-150 motion-safe:ease-out",
			},
		},
		isPassed: { true: { stop: "bg-foreground/50" }, false: { stop: "bg-foreground/30" } },
		isTaken: { true: { name: "text-foreground font-medium" } },
		isHidden: { true: { name: "opacity-0" } },
	},
});
