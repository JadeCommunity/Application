import { tv } from "tailwind-variants/lite";

export const composerClasses = tv({
	slots: {
		// The corners share their center with those of the button inside: its 8 points, the padding and the border.
		base: "corner-squircle w-full max-w-[560px] gap-3 rounded-[21px] p-3",
		prompt: "px-1 text-sm/5",
		controls: "flex-row items-center justify-end gap-3",
		model: "text-muted-foreground min-w-0 shrink truncate text-[13px]",
		effort: "shrink-0 text-[13px]",
	},
	variants: {
		floating: {
			// With this fill every text keeps 4.5 to 1 over a surface that is all white in dark or all black in light, measured
			// in the pixels of the window. The third level of text would need a fill of 86, which hides what passes behind.
			true: {
				base: "bg-card/70 backdrop-blur-md",
				prompt: "placeholder:text-muted-foreground",
				effort: "text-muted-foreground",
			},
			false: { base: "bg-card", effort: "text-tertiary" },
		},
		wholeDraft: {
			true: {},
			// Ten lines, so that the transcript keeps most of a small window.
			false: { prompt: "max-h-[200px]" },
		},
	},
	defaultVariants: { floating: false, wholeDraft: false },
});
