import { tv } from "tailwind-variants/lite";

export const messageClasses = tv({
	slots: {
		base: "w-full max-w-[680px] self-center",
		person: "bg-muted corner-squircle max-w-[520px] self-end rounded-xl px-4 py-2.5",
		// The boxes that TextView draws around parts of a message have round corners of their own.
		box: "corner-squircle",
		text: "text-foreground text-sm/6",
	},
});
