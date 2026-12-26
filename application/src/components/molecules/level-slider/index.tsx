import type { ConfigurationOptionChoice } from "jade-client";
import type { ViewStyle } from "nsh";

import { cleanup, computed, effect, keymap, PanResponder, signal, Text, token, View } from "nsh";

import { filmedDrag, mixColors, trial } from "../agent-picker/trial";
import { levelSliderClasses } from "./classes";

/** From the end of the track to the first stop, in points: half of the thumb and the gap around it. */
const INSET = 12;

/** The least space between two names, in points. */
const NAME_SPACE = 6;

/** The strength of the fill at the first level. The last one has all of it. */
const WEAKEST = 0.4;

type LevelSliderProperties = {
	/** What it sets, for screen readers, such as the effort. */
	label: string;

	/** The levels in the order of the agent. */
	levels: readonly ConfigurationOptionChoice[];
	value?: string;

	/** The person let go at a level, or went there with a key. A drag tells of nothing that it passes. */
	onPick: (value: string) => void;

	/** The level that the thumb is nearest to while the person holds it. */
	onPass?: (value: string | undefined) => void;
};

/**
 * One of a few levels with a name, on a track with a stop for each. NSH has a `Slider`, whose value screen readers hear as a
 * number, and these levels have only names. The thumb follows the pointer and rests only on a stop.
 */
export function LevelSlider(properties: LevelSliderProperties) {
	let start = 0;

	const width = signal(0);
	const isFocused = signal(false);

	/** Where the person holds the thumb, in points. */
	const held = signal<number>();
	const nameWidths = signal<readonly number[]>([]);

	const last = () => Math.max(1, properties.levels.length - 1);
	const placeOf = (index: number) => INSET + (index * Math.max(0, width() - 2 * INSET)) / last();
	const nearest = (place: number) =>
		Math.max(0, Math.min(last(), Math.round(((place - INSET) * last()) / Math.max(1, width() - 2 * INSET))));

	const taken = computed(() => properties.levels.findIndex(({ value }) => value === properties.value));
	const shown = computed(() => {
		const place = held();

		return place === undefined ? taken() : nearest(place);
	});

	const place = () => held() ?? placeOf(Math.max(0, taken()));
	const classes = () => levelSliderClasses({ isHeld: held() !== undefined, tone: trial().tone });

	/** Without room for every name, those of both ends show, and the one that is taken over the track. */
	const isCrowded = computed(() => {
		const gap = Math.max(0, width() - 2 * INSET) / last();
		const widths = nameWidths();

		return widths.some((own, index) => {
			const next = widths[index + 1];

			return next !== undefined && (own + next) / 2 + NAME_SPACE > gap;
		});
	});

	const hold = (point: number) => {
		held.set(Math.max(INSET, Math.min(width() - INSET, point)));
		properties.onPass?.(properties.levels[shown()]?.value);
	};

	const release = (isTaken: boolean) => {
		const level = properties.levels[shown()];
		held.set(undefined);
		properties.onPass?.(undefined);

		if (isTaken && level && level.value !== properties.value) properties.onPick(level.value);
	};

	Object.assign(filmedDrag, { hold, release });

	const drag = PanResponder.create({
		onStartShouldSetPanResponder: () => true,
		onPanResponderTerminationRequest: () => false,
		onPanResponderGrant: ({ locationX }) => {
			start = locationX;
			hold(start);
		},
		onPanResponderMove: (_, { dx }) => hold(start + dx),
		onPanResponderRelease: () => release(true),
		onPanResponderTerminate: () => release(false),
	});

	const go = (index: number) => {
		const level = properties.levels[Math.max(0, Math.min(properties.levels.length - 1, index))];

		if (level && level.value !== properties.value) properties.onPick(level.value);
	};

	effect(() => {
		if (!isFocused()) return;

		const bindings = {
			left: () => go(taken() - 1),
			down: () => go(taken() - 1),
			right: () => go(taken() + 1),
			up: () => go(taken() + 1),
			home: () => go(0),
			end: () => go(properties.levels.length - 1),
		};

		cleanup(keymap.bind(bindings, { when: "always" }));
	});

	const fill = (): ViewStyle => {
		const part = Math.max(0, shown()) / last();
		const strength = WEAKEST + (1 - WEAKEST) * part;

		// The other drawing: it goes from the mint to the amber, as in the concept.
		if (trial().tone === "warm")
			return { backgroundColor: mixColors(token("primary"), token("attention"), part), opacity: strength };

		return { opacity: strength };
	};

	const nameStyle = (index: number): ViewStyle => {
		const own = nameWidths()[index] ?? 0;

		return { left: Math.max(0, Math.min(width() - own, placeOf(index) - own / 2)) };
	};

	return (
		<View class={classes().base()}>
			<View
				{...drag.panHandlers}
				testID="levelSlider"
				accessible
				focusable
				role="adjustable"
				accessibilityLabel={properties.label}
				accessibilityValue={{ text: properties.levels[shown()]?.name }}
				accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
				onAccessibilityAction={({ actionName }) => go(taken() + (actionName === "increment" ? 1 : -1))}
				onFocus={() => isFocused.set(true)}
				onBlur={() => isFocused.set(false)}
				onLayout={({ bounds }) => width.set(bounds.size.width)}
				class={classes().track()}
			>
				<View
					class={classes().fill()}
					style={{ transform: [{ translateX: place() + INSET - width() }], pointerEvents: "none", ...fill() }}
				/>
				<Each of={[...properties.levels]} key={(level) => level.value}>
					{(_, index) => (
						<View
							class={levelSliderClasses({ isPassed: index() <= shown() }).stop()}
							style={{ left: placeOf(index()), pointerEvents: "none" }}
						/>
					)}
				</Each>
				<View class={classes().thumb()} style={{ transform: [{ translateX: place() }], pointerEvents: "none" }} />
			</View>
			<View accessibilityElementsHidden class={classes().names()}>
				<Each of={[...properties.levels]} key={(level) => level.value}>
					{(level, index) => (
						<Text
							class={levelSliderClasses({
								isTaken: index() === shown(),
								isHidden: isCrowded() && index() !== 0 && index() !== properties.levels.length - 1,
							}).name()}
							style={nameStyle(index())}
							onLayout={({ bounds }) =>
								nameWidths.update((widths) => Object.assign([...widths], { [index()]: bounds.size.width }))
							}
						>
							{level().name}
						</Text>
					)}
				</Each>
			</View>
		</View>
	);
}
