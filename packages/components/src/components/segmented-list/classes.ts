import { tv } from "tailwind-variants/lite";

import { focusRing } from "../../focus-ring";

export const segmentedListClasses = tv({
	slots: {
		// A row measures it, to know whether its control fits beside its texts.
		base: "@container gap-0.5",
	},
});

// The shape is that of Material 3 Expressive. The corners have 4 points, and 16 at the ends of the list. A whole item takes
// 12 under the pointer, and 16 while it is held, has the keyboard or is selected.
export const segmentedListItemClasses = tv({
	slots: {
		// The place of an item on a phone. It cuts off what goes over its corners, which stay while those of the item inside
		// move. iOS animates only corners that are alike: from others they start at 0, and to others they jump.
		frame: "corner-squircle overflow-hidden rounded-sm first:rounded-t-2xl last:rounded-b-2xl",
		base: [
			// A veil and no color of its own, so that the item stands out as much from a card as from the panel.
			"group bg-foreground/7 corner-squircle flex-row items-center gap-3 rounded-sm",
			// Only the corners move. A fill that fades would run behind the rest of the window as the theme changes. A duration
			// alone moves everything, so it has the same condition.
			"motion-safe:transition-[border-radius] motion-safe:duration-150 motion-safe:ease-out",
		],
		indicator: "border-tertiary group-checked:border-primary h-4 w-4 shrink-0 items-center justify-center border",
		mark: "opacity-0 group-checked:opacity-100",
		// It keeps its room, so that the texts stay where they are as another item is taken.
		check: "h-5 w-5 shrink-0 self-center",
		checkMark: "text-primary",
		body: "min-w-0 flex-1",
		content: "min-w-0",
		line: "flex-row items-baseline justify-between gap-3",
		value: "text-muted-foreground shrink-0 tabular-nums",
		texts: "gap-0.5",
		title: "text-foreground",
		detail: "text-muted-foreground group-checked:text-foreground",
	},
	variants: {
		framed: { true: {}, false: { base: "corner-squircle first:rounded-t-2xl last:rounded-b-2xl" } },
		kind: {
			// The control goes under the texts, and beside them where the list has room for both.
			row: {
				body: "items-start @md:flex-row @md:items-center @md:gap-4",
				content: "self-stretch @md:flex-1 @md:self-auto",
			},
			button: {},
			choice: {},
			menu: {},
			radio: { indicator: "rounded-full", mark: "bg-primary h-2 w-2 rounded-full" },
			checkbox: {
				indicator: "group-checked:bg-primary corner-squircle rounded-[5px]",
				mark: "text-primary-foreground",
			},
		},
		pressable: {
			true: {
				base: [
					focusRing,
					// The items nearly touch, so the ring goes inside.
					"focus-visible:-outline-offset-2",
					"hover:bg-foreground/9 active:bg-foreground/11 corner-squircle hover:rounded-xl focus-visible:rounded-2xl active:rounded-2xl",
					"checked:bg-primary/12 checked:hover:bg-primary/16 checked:active:bg-primary/20 corner-squircle checked:rounded-2xl checked:hover:rounded-2xl",
				],
				body: "flex-row items-center",
				content: "flex-1",
			},
		},
		inline: { true: { body: "flex-row items-center justify-between gap-3", content: "shrink self-auto" } },
		stacked: { true: {}, false: {} },
		tone: { accent: { title: "text-primary" }, negative: { title: "text-negative" } },
		// What stands beside free content stays on the line of the title.
		tall: { true: { base: "items-start" } },
		touch: {
			true: {
				base: "p-4",
				body: "gap-3",
				content: "gap-3",
				title: "text-body",
				detail: "text-subheadline",
				value: "text-body",
			},
			false: {
				base: "px-4 py-3",
				body: "gap-2",
				content: "gap-2",
				title: "text-[13px] font-medium",
				detail: "text-xs/[17px]",
				value: "text-[13px]",
			},
		},
	},
	compoundVariants: [
		{ stacked: true, class: { line: "flex-col items-stretch gap-1" } },
		{ inline: true, stacked: true, class: { body: "flex-col items-stretch" } },
	],
});
