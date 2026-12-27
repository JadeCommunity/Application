import { focusRing } from "@jade/components/focus-ring";
import { listRow, listRowDetail, pointedRow } from "@jade/components/list-row";
import { tv } from "tailwind-variants/lite";

import { pickerItem, pickerPopup, pickerPopupEnding } from "../../picker-look";

export const agentPickerClasses = tv({
	slots: {
		place: "min-w-0 shrink",

		// The button. The model gives way first, because its tooltip has all of it, and what the agent may do never does.
		name: "text-foreground min-w-0 shrink truncate text-[13px]",
		effort: "text-muted-foreground -ml-0.5 shrink-0 text-[13px] @max-[340px]/composer:hidden",
		mode: "corner-squircle -mr-1 ml-1 h-5 shrink-0 flex-row items-center gap-1 rounded-md",
		modeIcon: "text-muted-foreground",
		modeName: "text-muted-foreground text-[13px] @max-md/composer:hidden",

		popup: [pickerPopup, "w-[400px]"],
		popupEnding: pickerPopupEnding,

		// The search with the models, and the row of the agents in the room that the list leaves over itself.
		models: "min-h-0 shrink",
		searchBar: "border-border h-9 shrink-0 flex-row items-center gap-2 border-b px-3",
		searchIcon: "text-tertiary",
		search: "text-foreground placeholder:text-muted-foreground h-full min-w-0 flex-1 text-[13px]",
		list: "mt-9 min-h-0 shrink px-1 pb-1",
		group: "text-tertiary h-6 px-2 pt-1 text-xs",
		empty: "text-muted-foreground absolute top-18 right-0 left-0 px-3 py-2 text-[13px]/5",

		tabs: "absolute top-9 right-0 left-0 h-9 flex-row items-center gap-0.5 px-1.5",
		tab: [
			focusRing,
			pointedRow,
			"group checked:bg-foreground/14 corner-squircle size-7 cursor-default items-center justify-center rounded-md",
		],
		// The drawings of T-0237.
		tabsScroll: "absolute top-9 right-0 left-0 h-9",
		tabsInside: "h-9 flex-row items-center gap-0.5 px-1.5",
		divider: "bg-border mx-1 h-4 w-px shrink-0",
		tabChosen: [
			focusRing,
			pointedRow,
			"group corner-squircle bg-foreground/14 h-7 min-w-0 shrink cursor-default flex-row items-center gap-1.5 rounded-md px-2",
		],
		tabWord: [
			focusRing,
			pointedRow,
			"group checked:bg-foreground/14 corner-squircle h-7 max-w-[150px] shrink-0 cursor-default flex-row items-center gap-1.5 rounded-md px-2",
		],
		tabText:
			"text-muted-foreground group-checked:text-foreground min-w-0 shrink truncate text-xs group-checked:font-medium",
		tabNeed: "text-tertiary shrink-0 text-xs",
		tabDim: "opacity-50",
		listAlone: "min-h-0 shrink p-1",
		heading: "min-w-0 flex-1 flex-row items-center gap-2 pr-1.5",
		headingName: "text-muted-foreground min-w-0 shrink truncate text-xs font-medium",
		headingNeed: "text-tertiary min-w-0 shrink-[2] truncate text-xs",
		headingCount: "text-tertiary ml-auto shrink-0 text-xs tabular-nums",
		headingSign: "text-tertiary shrink-0",
		tabName: "text-tertiary ml-auto min-w-0 shrink truncate pr-1.5 text-xs",

		line: [listRow, "corner-squircle min-h-7 gap-2 rounded-md pr-0.5 pl-2 disabled:opacity-50"],
		lineBody: "min-w-0 flex-1 flex-row items-center gap-2",
		lineTexts: "min-w-0 flex-1 flex-row items-center gap-1.5 py-1",
		// A long name takes another line, because the end of it can be what tells it from the next one.
		lineName: "text-foreground min-w-0 shrink text-[13px]/5",
		lineCheck: "text-primary shrink-0 opacity-0 group-checked:opacity-100",
		// It keeps its room, so that no name wraps under the pointer.
		lineLevel: "shrink-0 flex-row items-center self-stretch opacity-0 group-focus:opacity-100",
		lineChanging: "text-muted-foreground shrink-0 text-xs",
		lineWord: "truncate pr-2 text-right text-xs",
		star: "size-7 shrink-0 items-center justify-center",

		need: "px-3 pb-2",
		refresh: "mx-3 mb-2 self-start",

		// It keeps its height for a model without levels, so that nothing moves under the pointer.
		effortPart: "border-border min-h-[82px] shrink-0 gap-1.5 border-t px-3 pt-2 pb-1.5",
		effortTitle: "h-5 flex-row items-center gap-1.5",
		effortModel: "text-muted-foreground min-w-0 shrink truncate text-xs",
		effortName: "text-foreground ml-auto shrink-0 text-xs font-medium",
		without: "text-muted-foreground text-xs",

		modePart: "border-border shrink-0 border-t p-1",
		modeButton: [
			focusRing,
			"focus-visible:-outline-offset-2",
			pointedRow,
			"corner-squircle aria-expanded:bg-foreground/8 h-8 cursor-default flex-row items-center gap-2 rounded-md px-2",
		],
		modeless: "h-8 flex-row items-center px-2",
		modeTitle: "text-foreground shrink-0 text-[13px]",
		modeDetail: "text-muted-foreground min-w-0 flex-1 truncate text-xs",
		chevron: "text-tertiary shrink-0",

		modes: [pickerPopup, "w-[400px] p-1"],
		modeItem: [...pickerItem, "py-1.5"],
		modeTexts: "min-w-0 flex-1",
		modeSentence: [listRowDetail, "text-xs/4"],
		warning: "flex-row items-center gap-1.5 pt-0.5",
		warningIcon: "text-attention shrink-0",
		warningText: "text-foreground text-xs/4",
		modeCheck: "text-primary shrink-0 opacity-0 group-checked:opacity-100",
	},
	variants: {
		// The mark shows in every width, because the name of the mode may not say it.
		unrestricted: { true: { mode: "bg-attention/20 px-1.5", modeIcon: "text-attention", modeName: "text-foreground" } },
		isPointed: { true: { lineWord: "text-foreground" }, false: { lineWord: "text-muted-foreground" } },
	},
});
