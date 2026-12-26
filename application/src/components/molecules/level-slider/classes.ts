import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

export const levelSliderClasses = tv({
	slots: {
		base: "gap-1",
		track: [focusRing, "bg-foreground/8 corner-squircle h-6 cursor-default overflow-hidden rounded-lg"],
		// It is as long as the track, and comes out of its start as far as the thumb.
		fill: "corner-squircle absolute inset-0 rounded-lg",
		stop: "absolute top-2.5 -ml-0.5 size-1 rounded-full",
		thumb:
			"border-border bg-background dark:bg-foreground corner-squircle absolute top-[3px] -left-[9px] size-[18px] rounded-md border shadow-sm",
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
		tone: { mint: { fill: "bg-primary" }, warm: {} },
	},
});
