import { tv } from "tailwind-variants/lite";

export const agentStatusClasses = tv({
	slots: {
		base: "gap-1",
		state: "flex-row items-start gap-1.5",
		// In the middle of the first line.
		iconPlace: "h-[17px] shrink-0 justify-center",
		stateIcon: "",
		stateText: "text-foreground min-w-0 flex-1",
		hint: "text-muted-foreground",
		code: "bg-foreground/6 text-foreground font-mono text-[11px]",
	},
	variants: {
		ready: {
			true: { stateIcon: "text-positive" },
			false: { stateIcon: "text-attention" },
		},
		touch: {
			true: { stateText: "text-subheadline", hint: "text-subheadline" },
			false: { stateText: "text-xs/[17px]", hint: "text-xs/[17px]" },
		},
	},
});
