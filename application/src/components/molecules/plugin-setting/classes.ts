import { tv } from "tailwind-variants/lite";

export const pluginSettingClasses = tv({
	slots: {
		// The button that takes back a change stands before the control where the control is at the end of the row, and after
		// it where the control starts under the texts, so that the control never moves for it.
		single: "items-center justify-end gap-1",
		field: "",
		number: "",
		several: "gap-2",
		rows: "gap-1.5",
		row: "min-w-0 flex-row gap-1",
		// The name of a variable goes over its value in a narrow window.
		variable: "min-w-0 flex-1 @md:flex-row",
		rowField: "flex-1",
		variableField: "@md:flex-1",
		// As high as the fields that were there, so that nothing moves.
		removed: "min-w-0 flex-1 flex-row items-center gap-2",
		removedName: "text-muted-foreground min-w-0 shrink truncate font-mono",
		// The least that WCAG 2.5.8 asks for, with 1 point to the border of the field on three sides.
		reveal: "-mr-[10px] h-6 w-6",
		buttons: "flex-row flex-wrap gap-2",
		value: "text-foreground min-w-0 shrink font-mono",
		values: "gap-1",
		readOnlyVariable: "min-h-7 flex-row items-center gap-2",
		variableName: "text-muted-foreground max-w-[50%] shrink font-mono",
		note: "text-muted-foreground",
	},
	variants: {
		touch: {
			true: {
				single: "min-w-0 flex-1 flex-row",
				field: "flex-1",
				row: "flex-1 items-center",
				variable: "gap-3",
				removed: "h-6",
				removedName: "text-sm",
				value: "text-sm",
				variableName: "text-sm",
				note: "text-sm",
				reveal: "-mr-[13px] h-9 w-9",
			},
			false: {
				single: "w-full flex-row-reverse @md:w-auto @md:flex-row",
				field: "flex-1 @md:w-60 @md:flex-none",
				number: "w-28",
				row: "items-start",
				variable: "gap-1",
				removed: "h-7",
				removedName: "text-xs/[17px]",
				value: "text-xs/[17px]",
				variableName: "text-xs/[17px]",
				note: "text-xs/[17px]",
			},
		},
	},
});
