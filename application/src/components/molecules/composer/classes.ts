import { tv } from "tailwind-variants/lite";

export const composerClasses = tv({
	slots: {
		base: "border-border bg-card w-full max-w-[680px] gap-3 rounded-2xl border p-3",
		prompt: "text-foreground placeholder:text-tertiary px-1 text-sm",
		controls: "flex-row items-center justify-end gap-3",
		model: "text-muted-foreground text-[13px]",
		effort: "text-tertiary text-[13px]",
	},
});
