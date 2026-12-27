import { tv } from "tailwind-variants/lite";

export const quotedLinesClasses = tv({
	slots: {
		base: "bg-foreground/4 corner-squircle overflow-hidden rounded-md py-1",
		line: "text-foreground pointer-coarse:text-footnote line-clamp-2 px-2 font-mono text-xs/5",
		more: "text-tertiary pointer-coarse:text-footnote px-2 text-xs/5",
	},
	variants: {
		sign: { added: { line: "bg-positive/14" }, removed: { line: "bg-negative/14" }, same: {} },
	},
});
