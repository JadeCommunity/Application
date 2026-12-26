import { tv } from "tailwind-variants/lite";

export const textFieldClasses = tv({
	slots: {
		base: "min-w-0 flex-row items-center gap-1",
		input: "min-w-0 flex-1",
	},
	variants: {
		touch: {
			true: { base: "min-h-6", input: "text-body" },
			false: { base: "bg-card corner-squircle h-7 rounded-lg px-[11px]", input: "text-[13px]" },
		},
		atEnd: { true: { input: "text-muted-foreground text-right" } },
	},
});
