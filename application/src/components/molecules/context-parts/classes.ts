import { tv } from "tailwind-variants/lite";

export const contextPartsClasses = tv({
	slots: {
		base: "gap-2",
		bar: "corner-squircle h-[22px] flex-row gap-0.5 overflow-hidden rounded-md",
		// A part takes the room of its tokens, and never less than what the eye still sees.
		segment: "min-w-[3px] basis-0 items-center justify-center overflow-hidden",
		segmentName: "text-context-foreground pointer-coarse:text-caption max-w-full px-1 text-[11px] font-medium",
		row: "h-6 flex-row items-center gap-2",
		mark: "corner-squircle size-2 shrink-0 rounded-[2px]",
		name: "text-foreground pointer-coarse:text-subheadline min-w-0 shrink text-[13px]",
		whole: "max-w-[320px]",
		tokens: "text-muted-foreground pointer-coarse:text-subheadline ml-auto shrink-0 text-[13px] tabular-nums",
		// As wide as 100%, so that the tokens end at one edge.
		share: "text-muted-foreground pointer-coarse:text-subheadline w-12 shrink-0 text-right text-[13px] tabular-nums",
	},
	variants: {
		kind: {
			systemPrompt: { segment: "bg-context-system-prompt", mark: "bg-context-system-prompt" },
			systemTools: { segment: "bg-context-system-tools", mark: "bg-context-system-tools" },
			mcpTools: { segment: "bg-context-mcp-tools", mark: "bg-context-mcp-tools" },
			projectInstructions: { segment: "bg-context-project-instructions", mark: "bg-context-project-instructions" },
			skills: { segment: "bg-context-skills", mark: "bg-context-skills" },
			messages: { segment: "bg-context-messages", mark: "bg-context-messages" },
			toolUses: { segment: "bg-context-tool-uses", mark: "bg-context-tool-uses" },
			other: { segment: "bg-context-other", mark: "bg-context-other" },
		},
		/** The name does not fit in the bar. Its row has it. */
		isCut: { true: { segmentName: "opacity-0" } },
	},
});
