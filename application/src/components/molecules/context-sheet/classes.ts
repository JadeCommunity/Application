import { tv } from "tailwind-variants/lite";

export const contextSheetClasses = tv({
	slots: {
		content:
			"pt-10 pr-[calc(env(safe-area-inset-right)+20px)] pb-[calc(env(safe-area-inset-bottom)+20px)] pl-[calc(env(safe-area-inset-left)+20px)]",
	},
});
