import { tv } from "tailwind-variants/lite";

export const newSessionClasses = tv({
	slots: {
		base: "flex-1",
		content: "items-center px-6 py-8",
		column: "w-full max-w-[680px] gap-3",
		notice: "border-border corner-squircle flex-row items-start gap-3 rounded-[21px] border p-3",
		noticeIcon: "text-muted-foreground mt-0.5",
		noticeTexts: "min-w-0 flex-1 gap-1",
		noticeTitle: "text-foreground text-sm font-medium",
		noticeText: "text-muted-foreground text-[13px]",
	},
});
