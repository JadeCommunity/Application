import { tv } from "tailwind-variants/lite";

export const noAgentClasses = tv({
	slots: {
		// The look of the notice of a link, which stands in the same place.
		base: "border-border corner-squircle gap-3 rounded-[21px] border p-4",
		texts: "gap-1",
		title: "text-foreground pointer-coarse:text-body text-sm font-medium",
		text: "text-muted-foreground pointer-coarse:text-subheadline text-[13px]/5",
		agents: "gap-3",
		agent: "flex-row items-start gap-2",
		mark: "h-4 w-4 shrink-0 items-center justify-center",
		details: "min-w-0 flex-1 gap-0.5",
		name: "text-muted-foreground pointer-coarse:text-footnote/4.5 text-xs/4",
		button: "self-start",
	},
});
