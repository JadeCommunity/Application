import { listRowDetail } from "@jade/components/list-row";
import { tv } from "tailwind-variants/lite";

import { pickerCheck } from "../../picker-look";

export const projectOptionClasses = tv({
	slots: {
		base: "min-w-0 flex-1 flex-row items-center gap-2",
		texts: "min-w-0 flex-1",
		title: "text-foreground text-[13px]/5",
		detail: [listRowDetail, "text-xs/4"],
		check: pickerCheck,
		whole: "max-w-[360px]",
	},
});
