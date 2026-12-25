import type { PanelTab } from "../../../navigation/panels";
import type { SessionView } from "../../../views/registry";
import type { ScrollRef, ViewRef } from "nsh";

import { cleanup, effect, keymap, reduceMotion, Scroll, signal, untracked, View } from "nsh";
import { Tabs } from "nsh/base";
import { t } from "nsh/i18n";

import { tabParts, tabTitle } from "../../../navigation/panels";
import { OpenView } from "../../molecules/open-view";
import { ViewTab } from "../../molecules/view-tab";
import { viewTabsClasses } from "./classes";

export type ViewTabsRef = {
	/** Moves the keyboard to the tab in front. */
	focus: () => void;
};

type ViewTabsProperties = {
	tabs: PanelTab[];

	/** The identifier of the tab in front. */
	selected?: string;

	/** Every view, and those that the session can open. */
	views: readonly SessionView[];
	offered: readonly SessionView[];

	ref: (tabs: ViewTabsRef) => void;
	onOpen: (view: SessionView) => void;
	onSelect: (tab: string) => void;
	onClose: (tab: string) => void;
};

// How far a tab fades out at an end of the strip that has more tabs past it.
const FADE_WIDTH = 24;

/** The tabs of a panel, for its title bar. A strip too narrow for them scrolls, with the button to open one beside it. */
export function ViewTabs(properties: ViewTabsProperties) {
	const classes = () => viewTabsClasses();

	/** Those that a new tab can show. One that has a single tab has it already. */
	const canOpenMore = () =>
		properties.offered.filter(
			({ identifier, isSingle }) => isSingle !== true || !properties.tabs.some(({ view }) => view === identifier),
		);

	const elements = new Map<string, ViewRef>();

	const offset = signal(0);
	const stripWidth = signal(0);
	const listWidth = signal(0);

	// Whether there are more tabs before the strip and after it. As tabs close, the strip can lose the offset it had.
	const hidden = () => {
		const room = Math.max(0, listWidth() - stripWidth());
		const place = Math.min(offset(), room);

		return { before: place > 0, after: place < room };
	};
	const fade = () => {
		const { before, after } = hidden();

		if (!before && !after) return undefined;

		const start = before ? FADE_WIDTH : 0;
		const end = stripWidth() - (after ? FADE_WIDTH : 0);

		return `linear-gradient(to right, transparent, black ${start}px, black ${end}px, transparent)`;
	};

	const selectedElement = () => (properties.selected === undefined ? undefined : elements.get(properties.selected));

	// A tab that has just opened has its element at the end of the turn.
	const focus = () => queueMicrotask(() => selectedElement()?.focus());

	properties.ref({ focus });

	// The strip shows the tab in front whole, clear of the fade where there are more tabs past it.
	let strip: ScrollRef | undefined;
	const reveal = async (element: ViewRef, width: number) => {
		const measured = await element.measure();

		if (measured === null) return;

		const { origin, size } = measured.bounds;
		const isLast = properties.tabs.at(-1)?.identifier === properties.selected;
		const start = Math.max(0, origin.x - FADE_WIDTH);
		const end = origin.x + size.width + (isLast ? 0 : FADE_WIDTH);
		const place = Math.min(start, Math.max(untracked(offset), end - width));

		if (place !== untracked(offset)) strip?.scrollTo({ x: place, animated: !reduceMotion() });
	};

	effect(() => {
		const element = selectedElement();
		const width = stripWidth();

		if (element && width > 0) void reveal(element, width);
	});

	// The keyboard is on the tab in front. As that goes, it moves to the next one there.
	const closeSelected = () => {
		if (properties.selected === undefined) return;

		properties.onClose(properties.selected);
		focus();
	};

	// Delete belongs to the tabs only while the keyboard is on one.
	let unbind = () => {};
	const bind = () => {
		unbind = keymap.bind({ backspace: closeSelected, delete: closeSelected });
	};

	cleanup(() => unbind());

	return (
		<View class={classes().base()}>
			<View class={viewTabsClasses({ hides: hidden().before }).edge()} />
			<Scroll
				ref={(element) => (strip = element)}
				horizontal
				desktop={{ windowDrag: false }}
				scrollbar={false}
				class={classes().strip()}
				style={{ maskImage: fade() }}
				onLayout={({ bounds }) => stripWidth.set(bounds.size.width)}
				onScroll={(event) => offset.set(event.offset.x)}
			>
				<Tabs
					orientation="horizontal"
					accessibilityLabel={t("viewPanel.tabs")}
					class={classes().list()}
					onLayout={({ bounds }) => listWidth.set(bounds.size.width)}
					onFocusIn={bind}
					onFocusOut={() => unbind()}
				>
					<Each of={properties.tabs} key={(tab) => tab.identifier}>
						{(tab) => {
							const { identifier } = tab();
							const view = () => properties.views.find((candidate) => candidate.identifier === tab().view);

							cleanup(() => elements.delete(identifier));

							return (
								<ViewTab
									ref={(element) => elements.set(identifier, element)}
									name={tabParts(tab(), view()).name}
									number={tabParts(tab(), view()).number}
									title={tabTitle(tab(), view())}
									icon={view()?.icon}
									selected={identifier === properties.selected}
									onSelect={() => properties.onSelect(identifier)}
									onClose={() => properties.onClose(identifier)}
								/>
							);
						}}
					</Each>
				</Tabs>
			</Scroll>
			<View class={viewTabsClasses({ hides: hidden().after }).edge()} />
			<View class={classes().space()} />
			<If when={canOpenMore().length > 0}>
				<OpenView views={canOpenMore()} onOpen={properties.onOpen} />
			</If>
		</View>
	);
}
