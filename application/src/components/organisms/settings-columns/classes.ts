import { tv } from "tailwind-variants/lite";

import { textSelection } from "../../text-selection";

export const settingsColumnsClasses = tv({
	slots: {
		base: [textSelection, "bg-sidebar flex-1 flex-row"],
		// No word breaks in a page of this width, in English or in Portuguese.
		panelRegion: "min-w-[376px] flex-1 py-2 pr-2",
		panel: "border-border bg-background corner-squircle min-w-0 flex-1 overflow-hidden rounded-xl border",
		path: "min-w-0 flex-1",
		content: "flex-1",
		// The rows are at most 720 points wide, so that a control stays near its title in a large window.
		contentInside: "mx-auto w-full max-w-[752px] p-4",
	},
	variants: {
		// The button that leads back has its own room.
		hasParent: {
			true: {},
			false: { path: "pl-2" },
		},
	},
});
