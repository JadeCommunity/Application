import { tv } from "tailwind-variants/lite";

export const agentNeedClasses = tv({
	slots: {
		base: "gap-1",
		state: "text-foreground pointer-coarse:text-footnote/4.5 text-xs/4",
		hint: "text-muted-foreground pointer-coarse:text-footnote/4.5 text-xs/4",
		code: "bg-foreground/6 text-foreground pointer-coarse:text-caption font-mono text-[11px]",
	},
});
