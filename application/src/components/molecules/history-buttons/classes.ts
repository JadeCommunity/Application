import { tv } from "tailwind-variants/lite";

export const historyButtonsClasses = tv({
	slots: {
		// It stands after the title bars that it covers, which would take its presses otherwise.
		base: "absolute flex-row gap-0.5",
	},
});
