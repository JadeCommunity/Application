import { focusRing } from "@jade/components/focus-ring";
import { listRowDetail, pointedRow } from "@jade/components/list-row";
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

		models: "min-h-0 shrink",
		searchBar: "corner-squircle h-9 shrink-0 flex-row items-center gap-2 rounded-none px-3",
		searchIcon: "text-tertiary",
		search: "placeholder:text-muted-foreground h-full min-w-0 flex-1 text-[13px]",
		list: "border-border min-h-0 shrink border-t",
		listInside: "p-1",
		empty: "text-muted-foreground px-2 py-1.5 text-[13px]/5",

		line: "corner-squircle active:bg-foreground/20 min-h-7 cursor-default flex-row items-center gap-2 rounded-md pr-0.5 pl-2 disabled:bg-transparent disabled:opacity-50",
		lineTexts: "min-w-0 flex-1 flex-row items-center gap-1.5 py-1",
		// A long name takes another line, because the end of it can be what tells it from the next one.
		lineName: "text-foreground min-w-0 shrink text-[13px]/5",
		lineCheck: "text-primary shrink-0 opacity-0",
		// It keeps its room, so that no name wraps under the pointer.
		lineLevel: "shrink-0 flex-row items-center self-stretch opacity-0",
		lineChanging: "text-muted-foreground shrink-0 text-xs",
		lineWord: "truncate pr-2 text-right text-xs",
		star: "size-7 shrink-0 items-center justify-center opacity-0",

		need: "px-2 pb-2",
		refresh: "mx-2 mb-2 self-start",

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
		isMarked: { true: { line: "bg-foreground/14", lineLevel: "opacity-100", star: "opacity-100" } },
		isTaken: { true: { lineCheck: "opacity-100" } },
		isFavorite: { true: { star: "opacity-100" } },
		isPointed: { true: { lineWord: "text-foreground" }, false: { lineWord: "text-muted-foreground" } },
	},
});
