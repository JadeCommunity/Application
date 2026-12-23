import { tv } from "tailwind-variants/lite";

export const settingsClasses = tv({
	slots: {
		base: "",
		backdrop: "bg-black/40",
	},
	variants: {
		form: {
			// The corners share their center with those of the page in it: its 12 points, 8 of padding and the border. In the
			// smallest window the height leaves 38 points above, so that the modal stays under the buttons of the window.
			modal: {
				base: "border-border bg-sidebar corner-squircle m-auto h-[84%] max-h-[520px] w-[90%] max-w-[760px] overflow-hidden rounded-[21px] border shadow-2xl",
			},
			// The system draws the sheet, with its corners, its grabber and what is behind it.
			sheet: { base: "bg-background flex-1" },
			screen: { base: "bg-background flex-1" },
		},
	},
});
