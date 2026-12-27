import { tv } from "tailwind-variants/lite";

export const mentionedTextClasses = tv({
	// The same as in the field, where the text has a look of its own.
	slots: { mention: "bg-primary/20 corner-squircle rounded-sm" },
});
