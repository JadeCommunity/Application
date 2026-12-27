import { focusRing } from "@jade/components/focus-ring";
import { tv } from "tailwind-variants/lite";

export const draftCommentsClasses = tv({
	slots: {
		base: "w-full shrink-0 gap-1",
		line: "flex-row items-center gap-1",
		summary: [
			focusRing,
			"group hover:bg-foreground/6 active:bg-foreground/10 corner-squircle min-h-7 min-w-0 flex-1 cursor-default flex-row items-center gap-2 rounded-md px-1 pointer-coarse:min-h-11",
		],
		icon: "text-primary shrink-0",
		text: "text-muted-foreground pointer-coarse:text-subheadline shrink text-[13px]/5",
		list: "max-h-[168px] pointer-coarse:max-h-[220px]",
		row: "flex-row items-center gap-1",
		comment: [
			focusRing,
			"hover:bg-foreground/6 active:bg-foreground/10 corner-squircle min-w-0 flex-1 cursor-default rounded-md py-1 pr-1 pl-[26px] pointer-coarse:min-h-11 pointer-coarse:justify-center",
		],
		place: "text-tertiary pointer-coarse:text-footnote text-xs/4",
		words: "text-foreground pointer-coarse:text-subheadline text-[13px]/5",
	},
	variants: {
		/** The file has other lines there now. */
		isOutdated: { true: { place: "text-attention" } },
	},
});
