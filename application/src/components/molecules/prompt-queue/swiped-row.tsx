import type { JSX, PanEvent } from "nsh";

import { Icon } from "@jade/components/icon";
import { trash2Icon } from "@jade/icons";
import { createAnimatedValue, effect, reduceMotion, signal, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";
import { Haptics } from "nsh/mobile";

import { spring } from "../../motion";
import { swipedRowClasses } from "./classes";

/** The room of the button behind the row, in points. */
const BUTTON = 76;

/** The part of the row that a finger moves it by to remove the prompt without a press on the button. */
const WHOLE = 0.5;

/** How far a row that a finger let go of goes on by its speed, in seconds. */
const REACH = 0.1;

/** Farther than any row is wide, in points. */
const FAR = 2000;

// better-motion: 0.3 s is its spring for something small.
const SLIDE = spring(0.3);

/** How long the row takes to leave. better-motion: an exit is shorter than what shows something. */
const LEAVING_MILLISECONDS = 200;

type SwipedRowProperties = {
	/** Whether the prompt can be removed. The row stays in its place otherwise. */
	canRemove: boolean;

	/** Whether the button shows. One row of the list is open at a time. */
	isOpen: boolean;
	onOpenChange: (isOpen: boolean) => void;

	/** Removes the prompt, and says whether it is gone. */
	onRemove: () => Promise<boolean>;

	children: JSX.Element;
};

/**
 * A row that a finger moves to the left, as in Mail: a short way shows a red button behind it, and a long one removes the
 * prompt. NSH has no such rows of the system. The drag moves the row without our code, and a finger that goes up or down
 * scrolls the list.
 */
export function SwipedRow(properties: SwipedRowProperties) {
	const place = createAnimatedValue(0);
	const width = signal(0);
	const isLeaving = signal(false);

	// It stops at the right of its place, where nothing is behind it.
	const shown = place.interpolate({ inputRange: [-FAR, 0], outputRange: [-FAR, 0] });

	// At rest the red would show at the round corners of the row, and beside it while the menu of the system lifts it.
	const red = place.interpolate({ inputRange: [-1, 0], outputRange: [1, 0] });

	// The icon is in the middle of what shows of the red.
	const icon = place.interpolate({ inputRange: [-FAR, -BUTTON, 0], outputRange: [(BUTTON - FAR) / 2, 0, 0] });

	const goTo = async (end: number, velocity?: number) => {
		if (reduceMotion()) return place.set(end);

		await place.spring(end, { ...SLIDE, velocity });
	};

	// Only a finger opens it. Another row that opens closes it, and so do a press and a scroll of the list.
	effect(() => {
		if (!isLeaving() && !(properties.isOpen && properties.canRemove)) void goTo(0);
	});

	const remove = async () => {
		if (isLeaving()) return;

		isLeaving.set(true);
		Haptics.impact("medium");

		// A spring counts as over long after it looks so, and the red would wait for that.
		if (!reduceMotion()) await place.timing(-width(), { duration: LEAVING_MILLISECONDS, easing: "easeOut" });

		await properties.onRemove();

		// What is left of the prompt, or the prompt that the host kept, has the place of the row.
		place.set(0);
		isLeaving.set(false);
		properties.onOpenChange(false);
	};

	const release = ({ cancelled, value, velocity }: PanEvent) => {
		const reached = value?.x ?? 0;
		const end = reached + REACH * velocity.x;

		if (!cancelled && end < -WHOLE * width()) return void remove();

		if (cancelled || end > -BUTTON / 2) return properties.onOpenChange(false);

		void goTo(-BUTTON, velocity.x);
	};

	const classes = () => swipedRowClasses();

	return (
		<View class={classes().base()} onLayout={({ bounds }) => width.set(bounds.size.width)}>
			<If when={properties.canRemove || isLeaving()}>
				<View accessibilityElementsHidden={!properties.isOpen} class={classes().behind()} style={{ opacity: red }}>
					<Button
						testID="removeQueued"
						focusable={properties.isOpen}
						accessibilityLabel={t("queue.remove")}
						class={classes().button()}
						style={{ width: BUTTON }}
						onPress={() => void remove()}
					>
						<View style={{ translate: [icon, 0] }}>
							<Icon glyph={trash2Icon} size={20} class={classes().icon()} />
						</View>
					</Button>
				</View>
			</If>
			<View
				pan={properties.canRemove && !isLeaving() ? { x: place } : undefined}
				onPanStart={properties.canRemove ? () => properties.onOpenChange(true) : undefined}
				onPanEnd={properties.canRemove ? release : undefined}
				style={{ translate: [shown, 0] }}
			>
				{properties.children}
			</View>
		</View>
	);
}
