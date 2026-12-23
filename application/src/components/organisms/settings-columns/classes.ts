import { tv } from "tailwind-variants/lite";

export const settingsColumnsClasses = tv({
	slots: {
		base: "flex-1 flex-row",
		panelRegion: "min-w-0 flex-1 py-2 pr-2",
		panel: "border-border bg-background corner-squircle min-w-0 flex-1 overflow-hidden rounded-xl border",
		header: "border-border h-[35px] flex-row items-center border-b pr-1 pl-4",
		path: "min-w-0 flex-1",
		// The button almost fills the row, so its ring goes inside.
		close: "focus-visible:-outline-offset-2",
		content: "flex-1",
		// The rows are at most 720 points wide, so that a control stays near its title in a large window.
		contentInside: "mx-auto w-full max-w-[752px] p-4",
	},
});
