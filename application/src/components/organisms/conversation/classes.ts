import { tv } from "tailwind-variants/lite";

export const conversationClasses = tv({
	slots: {
		base: "flex-1",
		transcript: "flex-1",
		transcriptContent: "gap-6 px-6 py-8",
		composer: "items-center px-6 pb-5",
	},
});
