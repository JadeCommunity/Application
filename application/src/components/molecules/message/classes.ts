import { tv } from "tailwind-variants/lite";

export const messageClasses = tv({
	slots: {
		// Code and tables take all of it. What a person reads as text is narrower, so that its lines are easy to follow.
		base: "w-full max-w-[680px] self-center",
		prose: "w-full max-w-[560px] self-center",
		person: "bg-muted corner-squircle max-w-[520px] self-end rounded-xl px-4 py-2.5",
		// The boxes that TextView draws around parts of a message have round corners of their own.
		box: "corner-squircle",
		text: "text-foreground text-sm/6",
		// D-0092 keeps headings at 500 or less. The titles around the transcript have 13 points, so the scale is short.
		heading: "font-medium",
		heading1: "text-lg/7",
		heading2: "text-base/6",
		headingBelow: "text-sm/6",
	},
});
