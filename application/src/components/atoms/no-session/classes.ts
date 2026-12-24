import { tv } from "tailwind-variants/lite";

export const noSessionClasses = tv({
	slots: {
		base: "flex-1 items-center justify-center gap-3 p-6",
		text: "text-muted-foreground text-center text-[13px]",
	},
});
