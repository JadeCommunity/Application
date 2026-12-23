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
		surface: {
			card: { base: "bg-card", effort: "text-tertiary" },
			// The fill keeps every text at 4.5 to 1 over a transcript that is all white in dark or all black in light, measured in
			// the pixels of the window. The blur is for the systems of Apple before their version 26, which have no glass.
			glass: {
				base: "bg-card/50 glass backdrop-blur-xl",
				prompt: "placeholder:text-muted-foreground",
				effort: "text-muted-foreground",
			},
			// A plain blur takes no color of its own, so more of the fill has to hide what passes behind.
			frosted: {
				base: "bg-card/80 backdrop-blur-xl",
				prompt: "placeholder:text-muted-foreground",
				effort: "text-muted-foreground",
			},
		},
		wholeDraft: {
			true: {},
			// Ten lines, so that the transcript keeps most of a small window.
			false: { prompt: "max-h-[200px]" },
		},
	},
	defaultVariants: { surface: "card", wholeDraft: false },
});
