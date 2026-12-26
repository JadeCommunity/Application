import { focusRing } from "@jade/components/focus-ring";
import { listRowDetail } from "@jade/components/list-row";
import { tv } from "tailwind-variants/lite";

import { pickerCheck, pickerItem, pickerPopup, pickerPopupEnding } from "../picker-look";

export const lineCountsClasses = tv({
	slots: {
		base: "shrink-0 flex-row items-baseline gap-2",
		added: "text-positive text-xs tabular-nums",
		removed: "text-negative text-xs tabular-nums",
	},
});

export const changesPanelClasses = tv({
	slots: {
		base: "flex-1",
		bar: "h-10 shrink-0 flex-row items-center gap-3 pr-4 pl-2",
		scope: "text-foreground text-[13px]",
		popup: [pickerPopup, "w-[300px] p-1"],
		popupEnding: pickerPopupEnding,
		item: [...pickerItem, "py-1.5"],
		texts: "min-w-0 flex-1",
		title: "text-foreground text-[13px]/5",
		detail: [listRowDetail, "text-xs/4"],
		check: pickerCheck,
		space: "flex-1",
		count: "text-tertiary text-xs tabular-nums",
		list: "flex-1",
		listContent: "gap-5 px-3 pt-1 pb-4",
		heading: "flex-row items-center gap-1.5 px-1 pb-2",
		repository: "text-foreground shrink-0 text-xs font-medium",
		branchIcon: "text-tertiary ml-1 shrink-0",
		branch: "text-tertiary min-w-0 flex-1 text-xs",
		files: "gap-0.5",
		others: [
			focusRing,
			"group hover:bg-foreground/6 active:bg-foreground/10 corner-squircle mt-1 h-7 cursor-default flex-row items-center gap-2 rounded-lg px-1",
		],
		othersLabel: "text-tertiary text-xs",
		othersCount: "text-tertiary flex-1 text-xs tabular-nums",
	},
});

export const changedFileClasses = tv({
	slots: {
		// A part of a segmented list, whose corners follow from its place (D-0148).
		base: "bg-foreground/7 corner-squircle overflow-hidden rounded-sm first:rounded-t-2xl last:rounded-b-2xl",
		line: [
			focusRing,
			"focus-visible:-outline-offset-2",
			"group hover:bg-foreground/4 active:bg-foreground/8 h-8 cursor-default flex-row items-center gap-2 px-3",
		],
		name: "text-foreground max-w-[60%] shrink-0 text-[13px]",
		folder: "text-tertiary min-w-0 flex-1 text-xs",
		space: "flex-1",
		status: "text-tertiary shrink-0 text-xs",
		comments: "shrink-0 flex-row items-center gap-1",
		commentIcon: "text-primary",
		commentCount: "text-muted-foreground text-xs tabular-nums",
		change: "border-border bg-card border-t",
		add: "bg-primary corner-squircle h-4.5 w-4.5 cursor-default items-center justify-center rounded-md",
		addIcon: "text-primary-foreground",
		comment: "border-border bg-muted corner-squircle mx-3 my-2 gap-2 rounded-xl border p-3",
		commentHead: "flex-row items-center gap-2",
		commentWho: "text-muted-foreground flex-1 text-xs",
		commentText: "text-foreground text-[13px]/5",
		commentInput: "text-foreground placeholder:text-muted-foreground min-h-10 text-[13px]/5",
		commentButtons: "flex-row justify-end gap-2",
	},
	variants: {
		/** Others work in the folder too, and nobody said that the session changed the file. */
		isOther: { true: { name: "text-muted-foreground" } },
	},
});

export const placeClasses = tv({
	slots: {
		icon: "text-muted-foreground shrink-0",
		name: "text-foreground min-w-0 shrink truncate text-[13px] @max-[520px]/composer:hidden",
		popup: [pickerPopup, "w-[360px] p-1"],
		popupEnding: pickerPopupEnding,
		item: [...pickerItem, "py-1.5"],
		texts: "min-w-0 flex-1",
		title: "text-foreground text-[13px]/5",
		detail: [listRowDetail, "text-xs/4"],
		check: pickerCheck,
		repository: [...pickerItem, "h-6"],
		group: "text-tertiary px-2 pt-3 pb-1 text-xs",
		// The mark of a branch in the header of a session.
		mark: [
			focusRing,
			"hover:bg-foreground/8 active:bg-foreground/14 corner-squircle h-7 max-w-52 shrink-0 cursor-default flex-row items-center gap-1.5 rounded-lg px-2",
		],
		markName: "text-muted-foreground min-w-0 shrink truncate text-xs",
		// The line over the text of a composer.
		notice: "w-full shrink-0 cursor-default flex-row items-center gap-2 pl-1",
		noticeIcon: "text-primary shrink-0",
		noticeText: "text-muted-foreground min-w-0 flex-1 text-[13px]/5",
		noticeClose: "-my-1",
	},
});
