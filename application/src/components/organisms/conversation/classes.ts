import { tv } from "tailwind-variants/lite";

export const conversationClasses = tv({
	slots: {
		base: "flex-1",
		transcript: "flex-1",
		transcriptContent: "items-center px-6 py-8",
		messages: "w-full max-w-[680px] gap-6",
		personMessage: "bg-muted max-w-[520px] self-end rounded-xl px-4 py-2.5",
		messageText: "text-foreground text-sm/6",
		composer: "items-center px-6 pb-5",
	},
});
