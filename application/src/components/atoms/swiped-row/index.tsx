import type { Glyph } from "@jade/icons";
import type { JSX, PanEvent } from "nsh";

import { Icon } from "@jade/components/icon";
import { createAnimatedValue, effect, reduceMotion, signal, View } from "nsh";
import { Button } from "nsh/base";
import { Haptics } from "nsh/mobile";

import { spring } from "../../motion";
import { swipedRowClasses } from "./classes";

/** The room of the button behind the row, in points. */
const BUTTON = 76;

/** The part of the row that a finger moves it by to do what the button does without a press on it. */
const WHOLE = 0.5;

/** How far a row that a finger let go of goes on by its speed, in seconds. */
const REACH = 0.1;

/** Farther than any row is wide, in points. */
const FAR = 2000;

// better-motion: 0.3 s is its spring for something small.
const SLIDE = spring(0.3);

/** How long the row takes to leave. better-motion: an exit is shorter than what shows something. */
const LEAVING_MILLISECONDS = 200;

/** What the button behind a row does, and a long swipe too. */
export type SwipeAction = {
	/** What names the button in the tests. */
	name: string;

	label: string;
	icon: Glyph;
	tone: "primary" | "destructive";

	/** The row keeps its place after it, so it comes back and does not leave to the left. */
	keepsRow?: boolean;

	/** Resolves once it is done, or did not happen. */
	run: () => Promise<unknown>;
};

type SwipedRowProperties = {
	/** Without one the row stays in its place. */
	action?: SwipeAction;

	/** Whether the button shows. One row of the list is open at a time. */
	isOpen: boolean;
	onOpenChange: (isOpen: boolean) => void;

	/** The row. It needs a ground of its own, because the color of the button is behind it. */
	children: JSX.Element;
};

/**
 * A row that a finger moves to the left, as in Mail: a short way shows a button behind it, and a long one does what that
 * does. NSH has no such rows of the system. The drag moves the row without our code, and a finger that goes up or down
 * scrolls the list.
 */
export function SwipedRow(properties: SwipedRowProperties) {
	const place = createAnimatedValue(0);
	const width = signal(0);

	/** What the row leaves for. It can offer nothing any more by then, and its color still shows. */
	const leaving = signal<SwipeAction>();

	// It stops at the right of its place, where nothing is behind it.
	const shown = place.interpolate({ inputRange: [-FAR, 0], outputRange: [-FAR, 0] });

	// At rest the color would show at the round corners of the row, and beside it while the menu of the system lifts it.
	const color = place.interpolate({ inputRange: [-1, 0], outputRange: [1, 0] });

	// The icon is in the middle of what shows of the color.
	const icon = place.interpolate({ inputRange: [-FAR, -BUTTON, 0], outputRange: [(BUTTON - FAR) / 2, 0, 0] });

	const goTo = async (end: number, velocity?: number) => {
		if (reduceMotion()) return place.set(end);

		await place.spring(end, { ...SLIDE, velocity });
	};

	// Only a finger opens it. Another row that opens closes it, and so do a press and a scroll of the list.
	effect(() => {
		if (!leaving() && !(properties.isOpen && properties.action)) void goTo(0);
	});

	const act = async (action: SwipeAction) => {
		if (leaving()) return;

		Haptics.impact("medium");

		if (action.keepsRow) {
			properties.onOpenChange(false);
			await action.run();

			return;
		}

		leaving.set(action);

		// A spring counts as over long after it looks so, and the color would wait for that.
		if (!reduceMotion()) await place.timing(-width(), { duration: LEAVING_MILLISECONDS, easing: "easeOut" });

		await action.run();

		// What is left of the row, or one that nothing happened to, has its place again.
		place.set(0);
		leaving.set(undefined);
		properties.onOpenChange(false);
	};

	const release = ({ cancelled, value, velocity }: PanEvent) => {
		const { action } = properties;
		const reached = value?.x ?? 0;
		const end = reached + REACH * velocity.x;

		if (action && !cancelled && end < -WHOLE * width()) return void act(action);

		if (cancelled || end > -BUTTON / 2) return properties.onOpenChange(false);

		void goTo(-BUTTON, velocity.x);
	};

	return (
		<View class={swipedRowClasses().base()} onLayout={({ bounds }) => width.set(bounds.size.width)}>
			<If when={leaving() ?? properties.action}>
				{(action) => {
					const classes = () => swipedRowClasses({ tone: action().tone });

					return (
						<View
							accessibilityElementsHidden={!properties.isOpen}
							class={classes().behind()}
							style={{ opacity: color }}
						>
							<Button
								testID={action().name}
								focusable={properties.isOpen}
								accessibilityLabel={action().label}
								class={classes().button()}
								style={{ width: BUTTON }}
								onPress={() => void act(action())}
							>
								<View style={{ translate: [icon, 0] }}>
									<Icon glyph={action().icon} size={20} class={classes().icon()} />
								</View>
							</Button>
						</View>
					);
				}}
			</If>
			<View
				pan={properties.action && !leaving() ? { x: place } : undefined}
				onPanStart={properties.action ? () => properties.onOpenChange(true) : undefined}
				onPanEnd={properties.action ? release : undefined}
				style={{ translate: [shown, 0] }}
			>
				{properties.children}
			</View>
		</View>
	);
}
