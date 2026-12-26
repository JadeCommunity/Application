import { tv } from "tailwind-variants/lite";

export const settingNoteClasses = tv({
	slots: {
		base: "flex-row items-start gap-1.5",
		// In the middle of the first line.
		iconPlace: "h-[17px] shrink-0 justify-center",
		icon: "",
		text: "min-w-0 flex-1",
	},
	variants: {
		attention: {
			true: { icon: "text-attention", text: "text-foreground" },
			false: { icon: "text-tertiary", text: "text-muted-foreground" },
		},
		touch: {
			true: { text: "text-footnote" },
			false: { text: "text-xs/[17px]" },
		},
	},
});
