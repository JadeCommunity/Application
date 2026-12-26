import type { JSX, ScrollRef, ViewStyle } from "nsh";

import { cleanup, computed, inputModality, keymap, Scroll, signal, untracked, View } from "nsh";

import { createEdgeFade } from "../../edge-fade";
import { scrollRegionClasses } from "./classes";

/** Over how many points the content fades out at an edge with more of it, which is less than a line of a text. */
const FADE = { vertical: 16, horizontal: 24 };

/** How far an arrow goes, in points: about two lines of a text, or a word or two of one. */
const STEP = { vertical: 40, horizontal: 80 };

type ScrollRegionProperties = {
	/** What it holds, for screen readers. */
	label: string;

	/** Scrolls sideways. */
	horizontal?: boolean;

	/** The name that tests find it by. */
	testID?: string;

	/** Where it sits in its parent, as classes of layout. */
	class?: string;

	/** The layout of what it holds, as classes. */
	contentClass?: string;

	/** What of its layout is computed as it runs, such as a height. */
	style?: ViewStyle;

	/** Takes its element, such as to scroll it. */
	ref?: (element: ScrollRef) => void;

	/** Tells how high what it holds is, in points. */
	onContentHeight?: (height: number) => void;

	/** Tells whether the end of it is out of sight, or its right edge where it scrolls sideways. */
	onEndHidden?: (isHidden: boolean) => void;

	children?: JSX.Element;
};

/**
 * A part of a screen that scrolls by itself. An edge fades where there is more behind it. While something is out of sight,
 * the region is a stop of Tab, and the arrows, Home and End scroll it.
 */
export function ScrollRegion(properties: ScrollRegionProperties) {
	let element: ScrollRef | undefined;
	let offset = 0;

	const classes = () => scrollRegionClasses({ horizontal: properties.horizontal });
	const viewport = signal({ width: 0, height: 0 });
	const content = signal({ width: 0, height: 0 });
	const hasKeyboard = signal(false);

	/** How far it can scroll, in points. */
	const range = computed(() =>
		Math.max(0, properties.horizontal ? content().width - viewport().width : content().height - viewport().height),
	);

	// A region can rest at a part of a point.
	const tellEnd = () => properties.onEndHidden?.(range() - offset >= 1);

	const goTo = (place: number) => {
		const next = Math.min(range(), Math.max(0, place));

		offset = next;
		tellEnd();
		element?.scrollTo(properties.horizontal ? { x: next, animated: false } : { y: next, animated: false });
	};

	const axis = () => (properties.horizontal ? "horizontal" : "vertical");
	const step = () => STEP[axis()];
	const fade = createEdgeFade(untracked(axis), FADE[untracked(axis)]);

	const back = () => goTo(offset - step());
	const forth = () => goTo(offset + step());

	// The arrows are those of the region only while it has the keyboard itself, and not a field or a button in it.
	let unbind = () => {};

	const bind = () => {
		unbind();
		unbind = keymap.bind(
			{
				...(properties.horizontal ? { left: back, right: forth } : { up: back, down: forth }),
				home: () => goTo(0),
				end: () => goTo(range()),
			},
			{ repeat: true },
		);
	};

	cleanup(() => unbind());

	return (
		<Scroll
			ref={(scroll) => {
				element = scroll;
				properties.ref?.(scroll);
			}}
			role="group"
			accessibilityLabel={properties.label}
			horizontal={properties.horizontal}
			focusable={range() > 0}
			scrollable={fade.scrollable()}
			fadingEdgeLength={fade.length}
			testID={properties.testID}
			class={classes().base({ class: properties.class })}
			// A mask would fade the ring too.
			style={{ ...properties.style, maskImage: hasKeyboard() ? undefined : fade.mask() }}
			onLayout={({ bounds }) => {
				viewport.set(bounds.size);
				fade.setViewport(bounds.size);
				tellEnd();
			}}
			onScroll={(event) => {
				offset = properties.horizontal ? event.offset.x : event.offset.y;
				fade.scrolled(event.offset);
				tellEnd();
			}}
			onFocus={() => {
				hasKeyboard.set(inputModality() === "keyboard");
				bind();
			}}
			onBlur={() => {
				hasKeyboard.set(false);
				unbind();
			}}
		>
			<View
				class={classes().content({ class: properties.contentClass })}
				onLayout={({ bounds }) => {
					content.set(bounds.size);
					fade.setContent(bounds.size);
					tellEnd();
					properties.onContentHeight?.(bounds.size.height);
				}}
			>
				{properties.children}
			</View>
		</Scroll>
	);
}
