import { tv } from "tailwind-variants/lite";

import { textSelection } from "../../text-selection";

export const shellClasses = tv({
	slots: {
		base: [textSelection, "bg-sidebar flex-1"],
		// The handle takes no room, because the border of the panel marks the edge. Its grip shows where to drag, while the
		// pointer is over the edge and until a drag ends.
		handle: "w-0",
		handleGrip:
			"bg-tertiary h-8 w-[3px] rounded-full opacity-0 transition-opacity duration-150 ease-out group-hover:opacity-100 group-active:opacity-100",
		// What is in a side keeps to the edge of the window, so the panel seems to move over it as it closes.
		side: "flex-row overflow-hidden transition-opacity ease-out",
		sideContent: "flex-1",
		sideTitleBar: "items-center",
		hideSide: "mr-2 ml-1",
		sidebarTitle: "min-w-0 flex-1 pl-2",
		sidebarTitleText: "text-foreground text-[13px] font-medium",
		viewPanelTitle: "min-w-0 flex-1 pl-2",
		panelRegion: "py-2",
		panel: "border-border bg-background corner-squircle min-w-0 flex-1 overflow-hidden rounded-xl border",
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
		canShow: { true: { showSide: "opacity-100" } },
		// The frame of the panel where no side is open. A group keeps a point for the line of its handle beside a side, even
		// a closed one, so 7 points make the frame 8.
		leftFrame: { true: { panelRegion: "pl-[7px]" } },
		rightFrame: { handle: { panelRegion: "pr-[7px]" }, window: { panelRegion: "pr-2" }, none: {} },
	},
	compoundVariants: [
		// Without the sidebar, the buttons that go back and forward are over the header, before this one. They take 58 points,
		// and the gap after them 8.
		{ edge: "left", canShow: true, class: { showSide: "w-[94px]" } },
		{ edge: "right", canShow: true, class: { showSide: "w-7" } },
	],
});
