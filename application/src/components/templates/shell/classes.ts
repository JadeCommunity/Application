import { tv } from "tailwind-variants/lite";

export const shellClasses = tv({
	slots: {
		base: "bg-sidebar flex-1",
		// The handle takes no room, because the border of the panel marks the edge. Its grip shows where to drag, while the
		// pointer is over the edge and until a drag ends.
		handle: "w-0",
		handleGrip:
			"bg-tertiary h-8 w-[3px] rounded-full opacity-0 transition-opacity duration-150 ease-out group-hover:opacity-100 group-active:opacity-100",
		// What is in a side keeps to the edge of the window, so the panel seems to move over it as it closes.
		side: "flex-row overflow-hidden transition-opacity ease-out",
		sideContent: "flex-1",
		// In full screen the window has no title bar to give the row its height.
		sideTitleBar: "h-[52px] items-center",
		hideSide: "mr-2 ml-1",
		sidebarTitle: "text-foreground min-w-0 flex-1 truncate pl-3 text-[13px] font-medium",
		viewPanelTitle: "min-w-0 flex-1 pl-2",
		panelRegion: "py-2",
		panel: "border-border bg-background corner-squircle min-w-0 flex-1 overflow-hidden rounded-xl border",
		// The panel's top row, 36 points from the panel's edge with its border and the line under it, so that its middle is
		// on the line of the window's buttons (D-0109). The line runs across the whole panel, because the title bar inside
		// pads only its content where it overlaps the buttons.
		panelHeader: "border-border h-[35px] border-b",
		// A title bar is never lower than the window's, which reaches past the header. The row inside it is not.
		panelTitleBar: "items-start",
		panelHeading: "h-[34px] min-w-0 flex-1 flex-row items-center gap-2 px-2",
		// The button stays in the row and its width moves with the side, so that the title slides aside instead of jumping
		// when the button comes or goes. The button keeps to its inner edge, so it slides in from the edge of the panel, and
		// it fades as the side moves.
		showSide: "w-0 overflow-hidden opacity-0 transition-opacity ease-out",
	},
	variants: {
		edge: {
			left: { showSide: "items-end" },
			right: { side: "justify-end", showSide: "items-start" },
		},
		state: {
			open: {},
			closing: { side: "pointer-events-none opacity-0", handleGrip: "invisible" },
			closed: { side: "invisible opacity-0", handleGrip: "invisible" },
		},
		canShow: { true: { showSide: "w-7 opacity-100" } },
		// The frame of the panel where no side is open. A group keeps a point for the line of its handle beside a side, even
		// a closed one, so 7 points make the frame 8.
		leftFrame: { true: { panelRegion: "pl-[7px]" } },
		rightFrame: { handle: { panelRegion: "pr-[7px]" }, window: { panelRegion: "pr-2" }, none: {} },
	},
});
