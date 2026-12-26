import { tv } from "tailwind-variants/lite";

export const formRowClasses = tv({
	slots: {
		sign: "text-tertiary",
		end: "shrink-0 flex-row items-center gap-1.5",
	},
});
