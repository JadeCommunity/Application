import { tv } from "tailwind-variants/lite";

export const conversationClasses = tv({
	slots: {
		base: "flex-1",
		transcript: "flex-1",
		transcriptContent: "gap-6 px-6 pt-8",
		// The transcript fades out as it comes to the composer. The blur of the composer is the one of macOS, which wipes out a
		// line of text at once, so without the fade that line looks cut at its edge. The sides are those of the content, which
		// leaves the scroll bar alone.
		fade: "from-background to-background/0 absolute inset-x-6 h-14 bg-linear-to-t",
		faded: "bg-background absolute inset-x-6 bottom-0",
		composer: "absolute inset-x-0 bottom-0 items-center px-6 pb-5",
	},
});
