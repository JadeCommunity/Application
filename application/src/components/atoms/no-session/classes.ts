import { tv } from "tailwind-variants/lite";

export const noSessionClasses = tv({
	slots: {
		base: "flex-1 items-center justify-center gap-3 p-6",
		text: "text-muted-foreground pointer-coarse:text-subheadline text-center text-[13px]",
	},
});
