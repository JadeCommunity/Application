import { tv } from "tailwind-variants/lite";

export const messageCommentsClasses = tv({
	slots: {
		base: "w-full max-w-[560px] gap-2 self-end",
		comment: "bg-muted corner-squircle gap-1.5 rounded-xl px-4 py-2.5",
		head: "flex-row items-center gap-1.5",
		icon: "text-primary shrink-0",
		name: "text-foreground pointer-coarse:text-footnote shrink-0 text-xs/4 font-medium",
		folder: "text-tertiary pointer-coarse:text-footnote min-w-0 flex-1 text-xs/4",
		place: "text-muted-foreground pointer-coarse:text-footnote shrink-0 text-xs/4",
		outdated: "text-muted-foreground pointer-coarse:text-footnote text-xs/4",
		text: "text-foreground pointer-coarse:text-body/6.5 text-sm/6",
	},
});
