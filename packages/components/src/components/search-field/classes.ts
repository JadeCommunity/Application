import { tv } from "tailwind-variants/lite";

export const searchFieldClasses = tv({
	slots: {
		base: "bg-muted corner-squircle h-7 flex-row items-center gap-2 rounded-lg px-[9px]",
		icon: "text-tertiary",
		input: "pointer-coarse:text-subheadline min-w-0 flex-1 text-[13px]",
		// 2 points from the border of the field on three sides.
		clear: "-mr-[7px] h-[22px] w-[22px]",
	},
});
