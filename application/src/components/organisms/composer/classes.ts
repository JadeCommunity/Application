import { tv } from "tailwind-variants/lite";

import { conversationWidth } from "../../conversation-width";

export const attachmentClasses = tv({
	slots: {
		base: "shrink-0 overflow-hidden",
		surface: "border-border bg-muted corner-squircle absolute inset-0 rounded-t-2xl border-x border-t",
		card: "shrink-0",
		// Inside of the edge of the surface, and in its color.
		cover: "bg-muted corner-squircle absolute inset-x-px top-px bottom-0 rounded-t-[15px]",
	},
	variants: {
		/** Another card takes its place, whose height the room gets meanwhile. */
		isOutgoing: { true: { card: "absolute inset-x-0 top-0" }, false: {} },
		/** A phone has no room to give away, so the card is as wide as the field there. */
		isPhone: {
			true: {},
			// Narrower than the field by the radius of its corners, so that the card meets the straight part of its edge.
			false: { base: "mx-[21px]" },
		},
	},
	defaultVariants: { isOutgoing: false, isPhone: false },
});

export const composerClasses = tv({
	slots: {
		base: ["@container/composer", conversationWidth],
		// Behind the upper corners of the field, where a card or a queue as wide as it goes on down to its edge.
		corners: "border-border bg-muted absolute inset-x-0 top-0 h-[28px] border-x",
		field: "w-full",
		// What stands over the text has a line of its own.
		top: "w-full shrink-0 gap-3",
		// A capsule of its own over the field, in line with it. The button has 4 points around what it draws.
		project: "mb-1 self-start",
		prompt: "placeholder:text-muted-foreground",
		buttons: "shrink-0 flex-row gap-1 self-end",
		stop: "h-7 w-7",
		// In a narrow field the text keeps the room, and the button stands in the row under it.
		stopAll: "@max-lg/composer:hidden",
		stopAllBelow: "@lg/composer:hidden",
		// The controls are outside of the edge of the field (D-0142), with their texts where that of the field starts.
		foot: "mt-1 h-7 flex-row items-center justify-between gap-2 px-2",
		choices: "ml-auto min-w-0 shrink flex-row items-center gap-2",
	},
	variants: {
		isPhone: {
			// A line of 56 points without the focus, which the buttons stand in, and with it a card with the text over them. Their
			// circles are 36 points high in 44, so 10 points stand around them, and the corners share their center. index.tsx has
			// the place of the text.
			true: {
				field: "corner-squircle min-h-14 rounded-[28px]",
				top: "px-[15px] pt-[15px]",
				prompt: "text-[17px]/[22px]",
			},
			false: {
				// The corners share their center with those of the buttons inside: its 8 points, the padding and the border.
				field: "corner-squircle gap-3 rounded-[21px] p-3",
				prompt: "py-1 pl-1 text-sm/5",
			},
		},
		surface: {
			card: { field: "bg-card" },
			// The fill keeps every text at 4.5 to 1 over a transcript that is all white in dark or all black in light, measured in
			// the pixels of the window. The blur is for the systems of Apple before their version 26, which have no glass.
			glass: { field: "glass backdrop-blur-xl" },
			// A plain blur takes no color of its own, so more of the fill has to hide what passes behind.
			frosted: { field: "bg-card/80 backdrop-blur-xl" },
		},
		wholeDraft: {
			// The buttons are under the text, so whoever presses it had all of that on the screen (D-0129).
			true: {},
			false: {},
		},
		/** Something stands over the text: images that wait, or that it is of a prompt in the queue. */
		hasTop: { true: {} },
		/** The most lines of the draft that show at once. */
		lines: {
			all: {},
			// The transcript keeps most of a small window.
			ten: { prompt: "max-h-[208px]" },
			// Under a card, as many as leave it the room for what it asks.
			seven: { prompt: "max-h-[148px]" },
			four: { prompt: "max-h-[88px]" },
			two: { prompt: "max-h-[48px]" },
			one: { prompt: "max-h-7" },
		},
	},
	compoundVariants: [
		{ isPhone: false, surface: "glass", class: { field: "bg-card/50" } },
		// Pictures pass behind that of a phone at half of its height, and its quiet words stand on capsules that are darker.
		{ isPhone: true, surface: "glass", class: { field: "bg-card/80" } },
		// The text stays at the top of a field that is still higher than it, on its way down from a new session.
		{
			isPhone: false,
			wholeDraft: false,
			class: { field: "flex-row items-end", prompt: "min-w-0 flex-1 self-start" },
		},
		// What stands over the text has a line of its own, over that of the text and the buttons.
		{ isPhone: false, wholeDraft: false, hasTop: true, class: { field: "flex-wrap" } },
	],
	defaultVariants: { isPhone: false, surface: "card", wholeDraft: false, hasTop: false, lines: "ten" },
});

export const phoneBarClasses = tv({
	slots: {
		base: "absolute inset-x-[5px] bottom-[5px] flex-row items-center",
		button: "shrink-0",
		// A long name gives way before the mode does, which has to be read.
		model: "shrink motion-safe:transition-opacity motion-safe:duration-100",
		text: "min-w-0 flex-1 px-1",
		line: "text-foreground line-clamp-1 text-[17px]/[22px]",
		end: "shrink-0 flex-row items-center",
	},
	variants: {
		// The model leaves its room to the text, and waits behind it. It comes back once the text is out of its way.
		isLine: { true: { model: "absolute left-11 opacity-0" }, false: { model: "motion-safe:delay-100" } },
	},
});
