import { tv } from "tailwind-variants/lite";

export const editNoticeClasses = tv({
	slots: {
		base: "w-full shrink-0 cursor-default flex-row items-start gap-2 pl-1",
		// On the first line of a text that has two.
		icon: "mt-0.75 shrink-0",
		text: "pointer-coarse:text-subheadline min-w-0 flex-1 text-[13px]/5",
		// As high as a line of the text, with the button reaching over it.
		cancel: "-my-1",
	},
	variants: {
		/** The prompt left the queue, which the person has to know before they send. */
		hasLeft: {
			true: { icon: "text-attention", text: "text-foreground" },
			false: { icon: "text-tertiary", text: "text-muted-foreground" },
		},
	},
});
