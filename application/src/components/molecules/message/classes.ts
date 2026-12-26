import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";

export const messageClasses = tv({
	slots: {
		base: [conversationWidth, "self-center"],
		// A line of about 75 characters is easy to follow. The space at the left keeps a long message apart from an answer in
		// a narrow panel too.
		personPlace: "w-full gap-2 pl-10",
		person: "bg-muted corner-squircle max-w-[560px] self-end rounded-xl px-4 py-2.5",
		text: "text-foreground pointer-coarse:text-body/6.5 text-sm/6",
	},
});
