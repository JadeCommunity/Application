import { tv } from "tailwind-variants/lite";

export const stepClasses = tv({
	slots: {
		base: "",
		room: "min-w-0 flex-1",
		count: "text-tertiary pointer-coarse:text-footnote shrink-0 text-xs tabular-nums",
		details: "gap-2 pt-1 pb-2",
	},
	variants: {
		/** The room of a line that may go to another step in a moment. */
		isBlank: { true: { base: "invisible" } },
	},
});

export const stepWordsClasses = tv({
	slots: {
		words: "text-muted-foreground pointer-coarse:text-subheadline min-w-0 shrink text-[13px]",
		verb: "text-muted-foreground pointer-coarse:text-subheadline shrink-0 text-[13px]",
		command: "text-muted-foreground pointer-coarse:text-footnote min-w-0 shrink font-mono text-xs",
	},
	variants: {
		/** What the agent does now stands out from what it did. */
		isOngoing: { true: { words: "text-foreground", verb: "text-foreground", command: "text-foreground" } },
	},
});

export const stepOutcomeClasses = tv({
	slots: {
		added: "text-positive pointer-coarse:text-footnote shrink-0 text-xs tabular-nums",
		removed: "text-negative pointer-coarse:text-footnote shrink-0 text-xs tabular-nums",
		// The color of attention is only for a dot: as a text it has too little contrast.
		dot: "bg-attention h-1.5 w-1.5 shrink-0 rounded-full",
		state: "text-tertiary pointer-coarse:text-footnote shrink-0 text-xs",
	},
	variants: {
		hasFailed: { true: { state: "text-negative" } },
		asks: { true: { state: "text-foreground" } },
	},
});

export const commandPartsClasses = tv({
	slots: {
		// In a narrow run the words need the room, and the whole command is behind the line.
		base: "shrink-0 flex-row items-center gap-1 @max-md/run:hidden",
		part: "bg-foreground/6 corner-squircle h-[18px] flex-row items-center gap-1 rounded-[5px] px-1.5 pointer-coarse:h-auto pointer-coarse:min-h-[18px]",
		// A file is a part of what the line says, so it stays in a narrow run and gives way there.
		file: "bg-foreground/6 corner-squircle h-[18px] min-w-0 shrink flex-row items-center gap-1 rounded-[5px] px-1.5 pointer-coarse:h-auto pointer-coarse:min-h-[18px]",
		more: "border-border corner-squircle h-[18px] justify-center rounded-[5px] border px-1.5 pointer-coarse:h-auto pointer-coarse:min-h-[18px]",
		icon: "text-tertiary shrink-0",
		name: "text-muted-foreground pointer-coarse:text-caption min-w-0 shrink truncate font-mono text-[11px]/[14px] tabular-nums",
	},
	variants: {
		isOngoing: { true: { name: "text-foreground" } },
	},
});
