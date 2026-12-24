import { tv } from "tailwind-variants/lite";

// As large as the buttons beside it, so that the pointer finds it as easily.
export const contextRingClasses = tv({
	slots: { base: "h-7 w-7 shrink-0 cursor-default items-center justify-center" },
});
