import { View } from "nsh";

import { levelBarsClasses } from "./classes";

/** The heights of the first bar and of the last one, in points. */
const LOWEST = 3;
const HIGHEST = 14;

const WIDTH = 5;

type LevelBarsProperties = {
	/** How many levels there are, and which one shows, from 0. Without any, no bar is lit. */
	count: number;
	level?: number;

	/** The model with this level is the one that is taken. */
	isTaken: boolean;

	/** How wide the place of a bar is, which is what the pointer hits, in points. */
	slotWidth: number;

	/** The level under the pointer, whose place shows. */
	pointed?: number;

	/** The pointer came over a bar, or left all of them. */
	onPoint?: (level: number | undefined) => void;
	onPress?: (level: number) => void;

	/** Where the bars sit in their parent, as classes of layout. */
	class?: string;
};

/**
 * The levels of a model as bars that rise, lit up to the one that shows. Only the order counts, because nobody says how far
 * apart two levels are. A word beside the bars has the name of the level, so screen readers skip them.
 */
export function LevelBars(properties: LevelBarsProperties) {
	const levels = () => Array.from({ length: properties.count }, (_, index) => index);

	const height = (index: number) =>
		properties.count < 2 ? HIGHEST : LOWEST + ((HIGHEST - LOWEST) * index) / (properties.count - 1);

	return (
		<View
			accessibilityElementsHidden
			class={levelBarsClasses().base({ class: properties.class })}
			onMouseLeave={() => properties.onPoint?.(undefined)}
		>
			<Each of={levels()}>
				{(index) => {
					const classes = () =>
						levelBarsClasses({
							isLit: index() <= (properties.level ?? -1),
							isTaken: properties.isTaken,
							isPointed: index() === properties.pointed,
						});

					return (
						<View
							testID={`bar-${index()}`}
							class={classes().slot()}
							style={{ width: properties.slotWidth }}
							focusable={false}
							onMouseMove={() => {
								if (properties.pointed !== index()) properties.onPoint?.(index());
							}}
							onPress={properties.onPress && (() => properties.onPress?.(index()))}
						>
							<View class={classes().bar()} style={{ width: WIDTH, height: height(index()) }} />
						</View>
					);
				}}
			</Each>
		</View>
	);
}
