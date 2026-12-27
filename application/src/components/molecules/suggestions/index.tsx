import type { Glyph } from "@jade/icons";
import type { ScrollRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { effect, platform, Scroll, signal, Text, untracked, View } from "nsh";

import { suggestionsClasses } from "./classes";

/** Something that the text can go on with. */
export type Suggestion = {
	identifier: string;
	icon: Glyph;
	name: string;

	/** What the person writes after it, such as the argument of a command. */
	hint?: string;

	/** What tells it from others of that name. It is cut at its start when it `isPath`. */
	detail: string;
	isPath?: boolean;

	/** What is special about it, at the end of its row. */
	note?: string;

	/** What screen readers say of it. */
	label: string;
};

type SuggestionsProperties = {
	/** What the list has, for screen readers. */
	label: string;

	items: readonly Suggestion[];

	/** The one that Return takes. */
	marked: string | undefined;

	/** Stands in the place of the items when there is none. */
	status?: string;

	/** How high the list can be, in points. */
	room: number;

	onMark: (identifier: string) => void;
	onTake: (identifier: string) => void;
};

/** The height of a row, and what is over and under all of them, in points. */
const ROW = platform.desktop ? 28 : 52;
const PADDING = platform.desktop ? 4 : 6;

/** The most rows at once. A longer list ends in the middle of one, so that the person sees that more follow. */
const MOST_ROWS = platform.desktop ? 8 : 4;

function heightOf(count: number, room: number): number {
	const most = Math.max(1, Math.min(MOST_ROWS, Math.floor((room - 2 * PADDING) / ROW - 0.5)));

	return count <= most ? count * ROW + 2 * PADDING : (most + 0.5) * ROW + PADDING;
}

/** The list over the composer with what the word at the caret can become. The keyboard stays in the text. */
export function Suggestions(properties: SuggestionsProperties) {
	let scroll: ScrollRef | undefined;
	let offset = 0;

	const classes = () => suggestionsClasses({ isPhone: !platform.desktop });
	const height = () => heightOf(properties.items.length, properties.room);

	// The keys bring the row that they reach in sight.
	effect(() => {
		const index = properties.items.findIndex(({ identifier }) => identifier === properties.marked);
		const top = index * ROW + PADDING;

		if (index === -1) return;

		const shown = untracked(height);
		const next = Math.max(Math.min(offset, top - PADDING), top + ROW + PADDING - shown, 0);

		if (next === offset) return;

		offset = next;
		scroll?.scrollTo({ y: next, animated: false });
	});

	return (
		<View testID="suggestions" class={classes().base()}>
			<If when={properties.items.length > 0} else={<Text class={classes().status()}>{properties.status}</Text>}>
				<Scroll
					ref={(element) => (scroll = element)}
					role="listbox"
					accessibilityLabel={properties.label}
					class={classes().list()}
					contentClass={classes().listInside()}
					style={{ height: height() }}
					keyboardShouldPersistTaps="handled"
					onScroll={({ offset: next }) => (offset = next.y)}
				>
					<Each of={properties.items} key={({ identifier }) => identifier}>
						{(item) => {
							const isMarked = () => properties.marked === item().identifier;
							const row = () => suggestionsClasses({ isPhone: !platform.desktop, isMarked: isMarked() });
							const cutName = signal(false);
							const cutDetail = signal(false);

							return (
								<View
									testID={`suggestion-${item().identifier}`}
									role="option"
									accessible
									accessibilityLabel={item().label}
									accessibilityState={{ selected: isMarked() }}
									focusable={false}
									class={row().row()}
									style={{ minHeight: ROW }}
									tooltip={
										<Tooltip
											align="start"
											label={`${item().name}\n${item().detail}`}
											disabled={!cutName() && !cutDetail()}
											class={row().whole()}
										/>
									}
									// Not as the pointer comes over it, because a list that scrolls brings rows under a pointer that rests.
									onMouseMove={() => properties.onMark(item().identifier)}
									onPress={() => properties.onTake(item().identifier)}
								>
									<Icon glyph={item().icon} size={platform.desktop ? 14 : 18} class={row().icon()} />
									<View class={row().texts()}>
										<SingleLine text={item().name} class={row().name()} onCutChange={(isCut) => cutName.set(isCut)} />
										<If when={item().hint}>{(hint) => <Text class={row().hint()}>{hint()}</Text>}</If>
										<If when={item().detail !== ""}>
											<SingleLine
												text={item().detail}
												cutsStart={item().isPath}
												class={row().detail()}
												onCutChange={(isCut) => cutDetail.set(isCut)}
											/>
										</If>
									</View>
									<If when={item().note}>{(note) => <Text class={row().note()}>{note()}</Text>}</If>
								</View>
							);
						}}
					</Each>
				</Scroll>
			</If>
		</View>
	);
}
