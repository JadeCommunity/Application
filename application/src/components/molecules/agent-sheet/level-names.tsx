import type { ConfigurationOptionChoice } from "jade-client";

import { signal, Text, View } from "nsh";

import { growing } from "../../text-size";
import { agentSheetClasses } from "./classes";

/** From the end of the slider of the system to its first tick, in points. */
const INSET = 18;

/** The height of a name in the default size of a text, in points. */
const LINE = 18;

/** The least space between two names, in points. */
const NAME_SPACE = 6;

type LevelNamesProperties = {
	levels: readonly ConfigurationOptionChoice[];
	shown?: string;
};

/** The names of the levels under their ticks. Without the room for all, those of both ends show. */
export function LevelNames(properties: LevelNamesProperties) {
	const width = signal(0);
	const widths = signal<readonly number[]>([]);
	const gap = () => Math.max(0, width() - 2 * INSET) / Math.max(1, properties.levels.length - 1);

	const isCrowded = () =>
		widths().some((own, index, all) => {
			const next = all[index + 1];

			return next !== undefined && (own + next) / 2 + NAME_SPACE > gap();
		});

	const place = (index: number) => {
		const own = widths()[index] ?? 0;

		return Math.max(0, Math.min(width() - own, INSET + index * gap() - own / 2));
	};

	return (
		<View
			accessibilityElementsHidden
			style={{ height: growing(LINE) }}
			onLayout={({ bounds }) => width.set(bounds.size.width)}
		>
			<Each of={[...properties.levels]} key={(level) => level.value}>
				{(level, index) => (
					<Text
						class={agentSheetClasses({
							isTaken: level().value === properties.shown,
							isHidden: isCrowded() && index() !== 0 && index() !== properties.levels.length - 1,
						}).name()}
						style={{ left: place(index()) }}
						onLayout={({ bounds }) =>
							widths.update((known) => Object.assign([...known], { [index()]: bounds.size.width }))
						}
					>
						{level().name}
					</Text>
				)}
			</Each>
		</View>
	);
}
