import { tv } from "tailwind-variants/lite";

export const settingsLinkClasses = tv({
	slots: {
		// As high as the line of the title, whatever the mark is.
		mark: "h-4 w-5 shrink-0 items-center justify-center",
		arrow: "text-tertiary",
	},
});
