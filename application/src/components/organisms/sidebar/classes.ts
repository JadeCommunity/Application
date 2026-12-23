import { tv } from "tailwind-variants/lite";

export const sidebarClasses = tv({
	slots: {
		base: "flex-1",
		titleBar: "items-center",
		workspace: "text-foreground flex-1 pl-3 text-[13px] font-medium",
		hide: "mr-2",
		tools: "mx-2 flex-row items-center gap-2",
		search: "flex-1",
		sessions: "flex-1",
		sessionsContent: "px-2 pb-4",
		group: "pt-6",
		groupLabel: "text-tertiary px-2 pb-2 text-xs",
		empty: "text-tertiary px-2 pt-6 text-[13px]",
		footer: "px-2 pb-2",
	},
});
