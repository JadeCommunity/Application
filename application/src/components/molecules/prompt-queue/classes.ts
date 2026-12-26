import { focusRing } from "@jade/components/focus-ring";
import { pressScale } from "@jade/components/press-scale";
import { tv } from "tailwind-variants/lite";

/** The space between two parts, as in a segmented list (D-0144). */
export const GAP = 2;

/** The edge of the surface, which is around the parts at the top and at both sides. */
export const EDGE = 1;

export const promptQueueClasses = tv({
	slots: {
		base: "shrink-0 overflow-hidden",
		surface: "border-border bg-muted corner-squircle absolute inset-0 border-x border-t",
		// It keeps to the top, so what joins at the end comes out from behind the field.
		content: "shrink-0 px-px pt-px",
		// Nothing of the transcript shows between two parts.
		parts: "bg-background corner-squircle gap-0.5",
		rows: "shrink-0",
		rowsContent: "gap-0.5",
	},
	variants: {
		/** The card of a request is over it, and both are one surface. */
		isBehind: {
			true: {},
			false: { surface: "corner-squircle rounded-t-2xl", parts: "corner-squircle rounded-t-[15px]" },
		},
		/** A line comes over the rows, which stay where they are meanwhile. */
		isPushed: { true: { base: "justify-end" } },
		/**
		 * As wide as the card of a request, which takes the same place (D-0142): as the field on a phone. There it is a card of
		 * its own over the glass, whose surface has `overflow-hidden` for the same reason as that of the request.
		 */
		isPhone: {
			true: {
				base: "corner-squircle rounded-2xl",
				surface: "corner-squircle overflow-hidden rounded-2xl border-b",
				content: "pb-px",
				parts: "corner-squircle overflow-hidden rounded-[15px]",
			},
			false: { base: "mx-[21px]" },
		},
		isEmpty: { true: {}, false: {} },
	},
	compoundVariants: [{ isPhone: true, isEmpty: false, class: { base: "mb-2" } }],
	defaultVariants: { isBehind: false, isPushed: false, isPhone: false, isEmpty: false },
});

export const queueLineClasses = tv({
	slots: {
		base: "bg-muted corner-squircle min-h-9 shrink-0 cursor-default flex-row items-start gap-2 rounded-sm py-1 pr-1 pl-3",
		// On the first line of a text that has two.
		icon: "mt-[7px] shrink-0",
		text: "text-foreground pointer-coarse:text-subheadline min-w-0 flex-1 py-1 text-[13px]/5",
	},
	variants: {
		attention: { true: { icon: "text-attention" }, false: { icon: "text-tertiary" } },
		/** The first part has the corners of the card. */
		isFirst: { true: { base: "corner-squircle rounded-t-[15px]" } },
	},
});

export const queuedPromptClasses = tv({
	slots: {
		base: [
			"group bg-muted corner-squircle rounded-sm",
			"motion-safe:transition-[border-radius] motion-safe:duration-150 motion-safe:ease-out",
		],
		prompt: [
			focusRing,
			// The rows nearly touch, so the ring goes inside.
			"corner-squircle min-h-9 cursor-default flex-row items-start gap-2 rounded-sm px-3 py-2 focus-visible:-outline-offset-2",
			// A finger needs 44 points. It is opaque, because a red button can be behind it.
			"pointer-coarse:bg-muted pointer-coarse:min-h-11 pointer-coarse:py-3",
		],
		// As high as a line of the text.
		mark: "h-5 w-3.5 shrink-0 items-center justify-center",
		markIcon: "text-tertiary",
		// The ring of what works, as in the session list.
		sending:
			"border-muted-foreground/30 border-t-primary motion-reduce:border-primary h-3 w-3 animate-spin rounded-full border-2 motion-reduce:animate-none",
		images: "shrink-0 flex-row gap-1",
		// It hangs over the padding, so that a row with images is as high as one with two lines.
		image: "bg-foreground/8 corner-squircle -my-0.5 h-6 w-6 items-center justify-center overflow-hidden rounded-md",
		picture: "h-6 w-6",
		imageEdge: "border-foreground/12 corner-squircle absolute inset-0 rounded-md border",
		moreImages: "text-muted-foreground pointer-coarse:text-footnote/5 text-xs/5 tabular-nums",
		text: "text-foreground pointer-coarse:text-subheadline line-clamp-2 min-w-0 flex-1 text-[13px]/5",
		writer: "text-muted-foreground",
		putBack: "text-foreground text-subheadline shrink-0 font-medium",
		// They cover the end of the text, so that nothing wraps anew as the pointer comes, and leave the ring of the row alone.
		actions: "absolute top-0.5 right-0.5 bottom-0.5 flex-row items-start",
		actionsFade: "h-full w-8 bg-linear-to-r",
		actionsButtons: "h-full flex-row items-start gap-0.5 py-0.5 pr-0.5",
	},
	variants: {
		isFirst: {
			true: {
				base: "corner-squircle rounded-t-[15px]",
				prompt: "corner-squircle rounded-t-[15px]",
				actionsButtons: "corner-squircle rounded-tr-[13px]",
			},
		},
		/**
		 * The person changes it in the composer, and the row marks which one that is. The fill lies over the gray of the queue,
		 * because alone over the background it is that same gray in some themes.
		 */
		isEdited: {
			true: { prompt: "bg-foreground/10 pointer-coarse:bg-foreground/10" },
			false: { actionsFade: "from-muted/0 to-muted", actionsButtons: "bg-muted" },
		},
		/** The pointer or the keyboard has it, and moves it over the others. */
		isOver: { true: { base: "z-10" } },
		isHeld: { true: { base: "corner-squircle rounded-xl shadow-md" } },
		/** What is left of a prompt that the person removed. */
		isRemoved: { true: { text: "text-muted-foreground", images: "opacity-50" } },
		/** Only the room of a prompt that left, so that the rows under it stay where they are. */
		isGone: { true: { prompt: "opacity-0", actions: "opacity-0" } },
		withoutText: { true: { text: "text-muted-foreground" } },
	},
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

/** A button on a row, whose fill the look of an `IconButton` would not show on. */
export const queueActionClasses = tv({
	slots: {
		base: [
			focusRing,
			pressScale,
			"hover:bg-foreground/10 active:bg-foreground/15 corner-squircle h-7 w-7 shrink-0 cursor-default items-center justify-center rounded-lg focus-visible:-outline-offset-2",
		],
	},
});
