import { tv } from "tailwind-variants/lite";

export const sessionPanelClasses = tv({
	slots: {
		base: "border-border bg-background min-w-0 flex-1 overflow-hidden rounded-xl border",
		// The panel's top row, 36 points from the panel's edge with its border and the line under it, so that its middle is
		// on the line of the window's buttons (D-0109). The line runs across the whole panel, because the title bar inside
		// pads only its content where it overlaps the buttons.
		header: "border-border h-[35px] border-b",
		// A title bar is never lower than the window's, which reaches past the header. The row inside it is not.
		titleBar: "items-start",
		heading: "h-[34px] min-w-0 flex-1 flex-row items-center gap-2 pr-4 pl-2",
		// The button stays in the row and its width moves with the sidebar, so that the path slides aside instead of
		// jumping when the button comes or goes. The button keeps to the right edge, so it slides in from the left, and it
		// fades as the sidebar moves.
		showSidebar: "w-0 items-end overflow-hidden opacity-0 transition-opacity ease-out",
		path: "min-w-0 flex-1 flex-row items-center gap-2",
		project: "text-muted-foreground text-[13px]",
		separator: "text-tertiary text-[13px]",
		title: "text-foreground min-w-0 shrink truncate text-[13px] font-medium",
		transcript: "flex-1",
		transcriptContent: "items-center px-6 py-8",
		messages: "w-full max-w-[680px] gap-6",
		personMessage: "bg-muted max-w-[520px] self-end rounded-xl px-4 py-2.5",
		messageText: "text-foreground text-sm/6",
		composer: "items-center px-6 pb-5",
	},
	variants: {
		sidebarHidden: { true: { showSidebar: "w-7 opacity-100" } },
	},
});
