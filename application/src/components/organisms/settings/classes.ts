import { tv } from "tailwind-variants/lite";

export const settingsClasses = tv({
	slots: {
		base: "",
		backdrop: "bg-black/40",
	},
	variants: {
		form: {
			// The corners share their center with those of the page in it: its 12 points, 8 of padding and the border. In the
			// smallest window the height leaves 48 points above, so that the modal stays under the buttons of the window. Below
			// 900 points 80% of the width would break words beside the controls, so there the modal takes up to 90%, or 720.
			modal: {
				base: "border-border bg-sidebar corner-squircle m-auto h-4/5 w-[90%] max-w-[720px] min-w-4/5 overflow-hidden rounded-[21px] border shadow-2xl",
			},
			// The system draws the sheet, with its corners, its grabber and what is behind it.
			sheet: { base: "bg-background flex-1" },
			screen: { base: "bg-background flex-1" },
		},
	},
});
