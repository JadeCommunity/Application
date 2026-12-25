import { listRowDetail } from "@jade/components/list-row";
import { tv } from "tailwind-variants/lite";

export const sessionOptionClasses = tv({
	slots: {
		base: "h-full min-w-0 flex-1 flex-row items-center gap-3",
		name: "min-w-0 flex-1 flex-row items-baseline gap-2",
		title: "text-foreground shrink text-[13px]",
		place: "shrink-0 flex-row items-baseline gap-1",
		placeName: [listRowDetail, "max-w-40 text-xs"],
		mark: "bg-attention -mr-1 h-2 w-2 shrink-0 rounded-full",
		state: "text-muted-foreground shrink-0 text-xs tabular-nums",
		whole: "max-w-[480px]",
	},
});
