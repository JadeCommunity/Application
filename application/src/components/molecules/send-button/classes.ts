import { focusRing } from "@jade/components/focus-ring";
import { pressScale } from "@jade/components/press-scale";
import { tv } from "tailwind-variants/lite";

export const sendButtonClasses = tv({
	slots: {
		base: [
			focusRing,
			pressScale,
			"corner-squircle h-7 w-7 shrink-0 cursor-default items-center justify-center rounded-lg",
		],
		// better-motion: the icon of a state that changes now and then cross-fades from a quarter of its size.
		arrowPlace:
			"absolute items-center justify-center transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-opacity motion-reduce:duration-150",
		squarePlace:
			"absolute items-center justify-center transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-opacity motion-reduce:duration-150",
		arrow: "",
		square: "bg-foreground corner-squircle h-2.5 w-2.5 rounded-[2.5px]",
	},
	variants: {
		look: {
			send: { base: "bg-primary hover:bg-primary/90 active:bg-primary/80", arrow: "text-primary-foreground" },
			nothing: { base: "bg-muted", arrow: "text-tertiary" },
			stop: { base: "bg-foreground/8 hover:bg-foreground/12 active:bg-foreground/18", arrow: "text-tertiary" },
		},
		stops: {
			true: { arrowPlace: "scale-25 opacity-0 motion-reduce:scale-100" },
			false: { squarePlace: "scale-25 opacity-0 motion-reduce:scale-100" },
		},
	},
});
