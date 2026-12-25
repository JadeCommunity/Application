import { tv } from "tailwind-variants/lite";

export const historyButtonsClasses = tv({
	slots: {
		// Over the title bars of both the sidebar and the panel, whichever is under it.
		base: "absolute z-10 flex-row gap-0.5",
	},
});
