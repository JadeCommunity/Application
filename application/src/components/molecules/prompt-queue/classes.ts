import { focusRing } from "@jade/components/focus-ring";
import { pressScale } from "@jade/components/press-scale";
import { platform } from "nsh";
import { tv } from "tailwind-variants/lite";

/** The part of the card behind the field, in points, so that its sides end at the round corners of that. */
export const OVERLAP = platform.desktop ? 20 : 28;

/** What the edge of the card and the space around its parts take over and under them, in points. */
export const EDGES = platform.desktop ? 13 : 9;

export const promptQueueClasses = tv({
	slots: {
		base: "shrink-0 overflow-hidden",
		surface: "border-border bg-card corner-squircle absolute inset-0 rounded-t-2xl border-x border-t",
		// It keeps to the top, so what joins at the end comes out from behind the field. Its lower padding is what OVERLAP hides.
		content: "shrink-0",
		rows: "shrink-0",
	},
	variants: {
		/** A line comes over the rows, which stay where they are meanwhile. */
		isPushed: { true: { base: "justify-end" } },
		/** Narrower than the field by less than its corners are round, so that the card comes out from behind it. */
		isPhone: {
			true: { base: "mx-1.5", content: "px-[5px] pt-[5px] pb-8" },
			false: { base: "mx-1", content: "px-[9px] pt-[7px] pb-[26px]" },
		},
	},
	defaultVariants: { isPushed: false, isPhone: false },
});

export const queueLineClasses = tv({
	slots: {
		base: "min-h-8 shrink-0 cursor-default flex-row items-start gap-2 py-0.5 pr-0.5 pointer-coarse:min-h-11 pointer-coarse:gap-3 pointer-coarse:py-1 pointer-coarse:pl-2.5",
		// In the column of the grips, on the first line of a text that has two.
		mark: "h-7 w-3.5 shrink-0 items-center justify-center pointer-coarse:h-9",
		icon: "",
		text: "text-foreground pointer-coarse:text-subheadline min-w-0 flex-1 py-1 text-[13px]/5 pointer-coarse:py-2",
		// As high as the first line of the text.
		end: "shrink-0 flex-row items-center pointer-coarse:min-h-9",
	},
	variants: {
		attention: { true: { icon: "text-attention" }, false: { icon: "text-tertiary" } },
		isStacked: { true: { base: "flex-wrap justify-end", text: "basis-4/5" } },
	},
});

export const queuedPromptClasses = tv({
	slots: {
		base: "corner-squircle rounded-lg",
		// A red button can be behind it on a phone.
		sheet: "bg-card flex-row items-start",
		line: "flex-row items-start",
		menu: "min-w-0 flex-1",
		prompt: [
			focusRing,
			// The rows touch, so the ring goes inside.
			"corner-squircle min-h-8 min-w-0 flex-1 cursor-default flex-row items-start gap-2 rounded-lg py-1.5 pr-2 focus-visible:-outline-offset-2",
			// A finger needs 44 points.
			"pointer-coarse:min-h-11 pointer-coarse:gap-3 pointer-coarse:py-3 pointer-coarse:pr-3 pointer-coarse:pl-2.5",
		],
		// As high as a line of the text.
		mark: "h-5 w-3.5 shrink-0 items-center justify-center",
		markIcon: "text-tertiary",
		// The ring of what works, as in the session list.
		sending:
			"border-muted-foreground/30 border-t-primary motion-reduce:border-primary h-3 w-3 animate-spin rounded-full border-2 motion-reduce:animate-none",
		// Over the grip that the row draws, with the room of a finger.
		grip: "absolute top-0 left-0 h-11 w-11",
		openingGrip: "absolute top-0 left-0 h-8 w-5 pointer-coarse:h-11 pointer-coarse:w-11",
		images: "shrink-0 flex-row items-center gap-1",
		// It hangs over the padding, so that a row with images is as high as one without.
		image: "bg-foreground/8 corner-squircle -my-0.5 h-6 w-6 items-center justify-center overflow-hidden rounded-md",
		picture: "h-6 w-6",
		imageEdge: "border-foreground/12 corner-squircle absolute inset-0 rounded-md border",
		moreImages: "text-muted-foreground pointer-coarse:text-footnote/5 text-xs/5 tabular-nums",
		text: "text-foreground pointer-coarse:text-subheadline flex-1 text-[13px]/5",
		// The message has the most of the line.
		writer: "text-muted-foreground pointer-coarse:text-subheadline max-w-2/5 min-w-0 shrink-0 truncate text-[13px]/5",
		// What goes on with it, where its buttons are otherwise.
		note: "text-muted-foreground pointer-coarse:text-subheadline shrink-0 text-[13px]/5",
		buttons: "flex-row items-start",
		buttonsFade: "from-card/0 to-card h-full w-8 bg-linear-to-r",
		buttonsRow: "h-full flex-row items-start",
		tooltip: "max-w-[480px]",
	},
	variants: {
		/**
		 * The buttons of the message that goes next, while it stands for the queue, have room of their own. Those of any other
		 * row lie over the end of its text, so that nothing moves as the pointer comes, and leave the ring of the row alone.
		 */
		hasRoom: {
			true: { buttons: "shrink-0", buttonsRow: "py-0.5 pr-0.5" },
			false: {
				buttons: "absolute top-0.5 right-0.5 bottom-0.5",
				buttonsRow: "bg-card corner-squircle rounded-r-md",
			},
		},
		/** The button that opens the queue is at the end of this row, or no button of this one stands under it. */
		toggle: { none: {}, beside: { buttons: "right-14" }, above: { buttonsRow: "pr-14" } },
		/** The number of the others is wider then. */
		isLarge: { true: {} },
		/** The pointer or the keyboard has it, and moves it over the others. */
		isOver: { true: { base: "z-10" } },
		isHeld: { true: { base: "bg-muted shadow-md", sheet: "bg-muted", markIcon: "text-primary" } },
		/** The person changes it in the composer, which has its text now. */
		isEdited: { true: { markIcon: "text-primary", text: "text-muted-foreground" } },
		/** What is left of a prompt that the person removed. */
		isRemoved: { true: { text: "text-muted-foreground line-through", images: "opacity-50" } },
		/** Only the room of a prompt that left, so that the rows under it stay where they are. */
		isGone: { true: { line: "opacity-0", sheet: "opacity-0" } },
		withoutText: { true: { text: "text-muted-foreground" } },
	},
	compoundVariants: [{ toggle: "beside", isLarge: true, class: { buttons: "right-20" } }],
});

/** A row of a phone that moves away from the button behind it. */
export const swipedRowClasses = tv({
	slots: {
		base: "overflow-hidden",
		behind: "bg-destructive absolute inset-0 items-end",
		button: "active:bg-foreground/15 h-full items-center justify-center",
		icon: "text-white",
	},
});

/** A button on a row. It has a fill under the pointer, because the row has none. */
export const queueButtonClasses = tv({
	slots: {
		base: [
			focusRing,
			pressScale,
			"group hover:bg-foreground/8 active:bg-foreground/15 corner-squircle h-7 min-w-7 shrink-0 cursor-default flex-row items-center justify-center gap-1 rounded-lg focus-visible:-outline-offset-2",
			"pointer-coarse:h-11 pointer-coarse:min-w-11 pointer-coarse:gap-1.5",
		],
		icon: "text-muted-foreground group-hover:text-foreground",
		label:
			"text-muted-foreground group-hover:text-foreground pointer-coarse:text-subheadline text-[13px]/5 font-medium tabular-nums",
	},
	variants: {
		hasLabel: { true: { base: "px-2 pointer-coarse:px-2.5" } },
		/** The one that opens the queue. It is as wide with the number of the others as without it. */
		isToggle: { true: { base: "my-0.5 w-14 justify-end px-2 pointer-coarse:my-0" } },
		isLarge: { true: { base: "w-20" } },
		/** The row that it stands on is in the hand of the pointer. */
		isHidden: { true: { base: "opacity-0" } },
	},
});
