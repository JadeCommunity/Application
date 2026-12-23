import { tv } from "tailwind-variants/lite";

export const shellClasses = tv({
	slots: {
		base: "bg-sidebar flex-1",
		// The handle draws nothing and takes no room: the panel's border marks the edge, and the pointer its cursor.
		handle: "w-0",
		sidebarRegion: "flex-row overflow-hidden transition-opacity ease-out",
		sidebarContent: "flex-1",
		sidebarTitleBar: "items-center",
		sidebarTitle: "text-foreground flex-1 pl-3 text-[13px] font-medium",
		hideSidebar: "mr-2",
		panelRegion: "py-2 pr-2",
		panel: "border-border bg-background corner-squircle min-w-0 flex-1 overflow-hidden rounded-xl border",
		// The panel's top row, 36 points from the panel's edge with its border and the line under it, so that its middle is
		// on the line of the window's buttons (D-0109). The line runs across the whole panel, because the title bar inside
		// pads only its content where it overlaps the buttons.
		panelHeader: "border-border h-[35px] border-b",
		// A title bar is never lower than the window's, which reaches past the header. The row inside it is not.
		panelTitleBar: "items-start",
		panelHeading: "h-[34px] min-w-0 flex-1 flex-row items-center gap-2 pr-4 pl-2",
		// The button stays in the row and its width moves with the sidebar, so that the title slides aside instead of
		// jumping when the button comes or goes. The button keeps to the right edge, so it slides in from the left, and it
		// fades as the sidebar moves.
		showSidebar: "w-0 items-end overflow-hidden opacity-0 transition-opacity ease-out",
	},
	variants: {
		sidebar: {
			open: {},
			closing: { sidebarRegion: "pointer-events-none opacity-0" },
			closed: { sidebarRegion: "invisible opacity-0" },
		},
		sidebarHidden: {
			true: {
				// The group keeps a point for the handle's line after the sidebar, even a closed one, so 7 points make the frame 8.
				panelRegion: "pl-[7px]",
				showSidebar: "w-7 opacity-100",
			},
		},
	},
});
