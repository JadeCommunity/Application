import { tv } from "tailwind-variants/lite";

export const conversationClasses = tv({
	slots: {
		base: "flex-1",
		transcript: "flex-1",
		transcriptContent: "gap-6 px-6 py-8",
		message: "w-full max-w-[680px] self-center",
		personMessage: "bg-muted corner-squircle max-w-[520px] self-end rounded-xl px-4 py-2.5",
		// The boxes that TextView draws around parts of a message have round corners of their own.
		messageBox: "corner-squircle",
		messageText: "text-foreground text-sm/6",
		composer: "items-center px-6 pb-5",
	},
});
