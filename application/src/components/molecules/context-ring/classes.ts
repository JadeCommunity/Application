import { tv } from "tailwind-variants/lite";

// As large as an `IconButton`, so that the pointer finds it as easily and it lines up with the buttons beside it.
export const contextRingClasses = tv({
	slots: { base: "h-7 w-7 shrink-0 cursor-default items-center justify-center" },
});
