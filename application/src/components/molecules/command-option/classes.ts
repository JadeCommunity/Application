import { listRowDetail } from "@jade/components/list-row";
import { tv } from "tailwind-variants/lite";

export const commandOptionClasses = tv({
	slots: {
		base: "min-w-0 flex-1 flex-row items-center gap-3",
		label: "text-foreground flex-1 text-[13px]",
		keys: [listRowDetail, "shrink-0 text-xs"],
		whole: "max-w-[480px]",
	},
});
