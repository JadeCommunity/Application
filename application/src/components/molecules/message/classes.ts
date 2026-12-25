import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";

export const messageClasses = tv({
	slots: {
		base: [conversationWidth, "self-center"],
		// A line of about 75 characters is easy to follow. The space at the left keeps a long message apart from an answer in
		// a narrow panel too.
		personPlace: "w-full gap-2 pl-10",
		person: "bg-muted corner-squircle max-w-[560px] self-end rounded-xl px-4 py-2.5",
		// The boxes that TextView draws around parts of a message have round corners of their own.
		box: "corner-squircle",
		// The keywords and the removed lines of NSH have too little contrast on `muted`, its color for a block of code.
		codeBlock: "bg-card corner-squircle",
		text: "text-foreground text-sm/6",
		// D-0092 keeps headings at 500 or less. The titles around the transcript have 13 points, so the scale is short.
		heading: "font-medium",
		heading1: "text-lg/7",
		heading2: "text-base/6",
		headingBelow: "text-sm/6",
	},
});
