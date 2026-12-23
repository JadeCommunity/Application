import { tv } from "tailwind-variants/lite";

export const shellClasses = tv({
	slots: {
		base: "bg-sidebar flex-1",
		// The handle draws nothing and takes no room: the panel's border marks the edge, and the pointer its cursor.
		handle: "w-0",
		sidebarRegion: "flex-row overflow-hidden transition-opacity ease-out",
		sidebarContent: "flex-1 flex-row",
		panel: "py-2 pr-2",
	},
	variants: {
		sidebar: {
			open: {},
			closing: { sidebarRegion: "pointer-events-none opacity-0" },
			closed: { sidebarRegion: "invisible opacity-0" },
		},
		// The group keeps a point for the handle's line after the sidebar, even a closed one, so 7 points make the frame 8.
		sidebarHidden: { true: { panel: "pl-[7px]" } },
	},
});
