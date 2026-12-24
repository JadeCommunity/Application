import { tv } from "tailwind-variants/lite";

export const pluginSettingClasses = tv({
	slots: {
		// The button that takes back a change stands before the control where the control is at the end of the row, and after
		// it where the control starts under the texts, so that the control never moves for it.
		single: "w-full flex-row-reverse items-center justify-end gap-1 @md:w-auto @md:flex-row",
		field: "flex-1 @md:w-60 @md:flex-none",
		number: "w-28",
		several: "gap-2",
		rows: "gap-1.5",
		row: "flex-row items-start gap-1",
		// The name of a variable goes over its value in a narrow window.
		variable: "min-w-0 flex-1 gap-1 @md:flex-row",
		rowField: "flex-1",
		variableField: "@md:flex-1",
		// 2 points from the edge of the field on three sides.
		reveal: "-mr-[9px] h-[22px] w-[22px]",
		buttons: "flex-row flex-wrap gap-2",
		value: "text-foreground min-w-0 shrink font-mono",
		values: "gap-1",
		readOnlyVariable: "min-h-7 flex-row items-center gap-2",
		variableName: "text-muted-foreground max-w-[50%] shrink font-mono",
		note: "text-muted-foreground",
	},
	variants: {
		touch: {
			true: { value: "text-sm", variableName: "text-sm", note: "text-sm", reveal: "-mr-[13px] h-9 w-9" },
			false: { value: "text-xs/[17px]", variableName: "text-xs/[17px]", note: "text-xs/[17px]" },
		},
	},
});
