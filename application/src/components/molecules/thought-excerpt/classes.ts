import { tv } from "tailwind-variants/lite";

export const thoughtExcerptClasses = tv({
	slots: {
		// The room closes over the lines from below.
		base: "overflow-hidden",
		// Under the title of the step, past its icon.
		lines: "mt-1 mb-2 ml-[22px] shrink-0",
		content: "gap-2",
		text: "text-muted-foreground pointer-coarse:text-subheadline text-[13px]/5",
	},
});
