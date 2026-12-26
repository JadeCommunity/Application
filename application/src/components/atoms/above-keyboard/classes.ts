import { tv } from "tailwind-variants/lite";

export const aboveKeyboardClasses = tv({
	base: "absolute inset-0",
	variants: { hasAnchor: { true: "", false: "mb-[env(keyboard-inset-height)]" } },
});
