import type { HistorySteps } from "../../../navigation/history";
import type { SettingsPage } from "../../../settings/pages";
import type { InputRef, ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { SearchField } from "@jade/components/search-field";
import { searchIcon, xIcon } from "@jade/icons";
import { cleanup, computed, effect, keymap, Scroll, signal, Text, untracked, View } from "nsh";
import { Tab, Tabs, TitleBar } from "nsh/base";
import { t } from "nsh/i18n";

import { pathTo } from "../../../settings/pages";
import { findPages } from "../../../settings/search";
import { EmptyState } from "../../molecules/empty-state";
import { emptyVariant } from "../../molecules/empty-state/variant";
import { HistoryButtons } from "../../molecules/history-buttons";
import { SIDE_TITLE_BAR_HEIGHT } from "../../molecules/panel-header/measures";
import { settingsNavigationClasses } from "./classes";

export type SettingsNavigationRef = {
	/** Moves the keyboard to the page that is marked in the list. */
	focus: () => void;

	/** Moves the keyboard to the search. */
	focusSearch: () => void;
};

type SettingsNavigationProperties = {
	ref: (list: SettingsNavigationRef) => void;

	/** Takes the person back and forward through the pages. */
	history: HistorySteps;

	pages: readonly SettingsPage[];

	/** The identifier of the open page, which stays open while a search leaves it out of the list. */
	selected: string;

	onSelect: (page: string) => void;
};

/** The column beside a page of the settings: the pages, and the search that finds them by what they hold. */
export function SettingsNavigation(properties: SettingsNavigationProperties) {
	const classes = () => settingsNavigationClasses();
	const search = signal("");
	const found = computed(() => findPages(properties.pages, search()));

	/** The page to mark in the list: the open one, or the one that leads to it when the list has only that. */
	const marked = computed(() => {
		const path = pathTo(properties.pages, properties.selected);

		return path.findLast((page) => found().includes(page))?.identifier;
	});

	const elements = new Map<string, ViewRef>();
	const focus = () => queueMicrotask(() => elements.get(untracked(marked) ?? "")?.focus());
	let hasKeyboard = false;

	// The keyboard stays on the marked page, also when that changes elsewhere, such as with the keys that go back.
	effect(() => {
		marked();

		if (hasKeyboard) focus();
	});

	const openFirst = () => {
		const [first] = found();

		if (first && search().trim() !== "") properties.onSelect(first.identifier);
	};

	// The list opens the page that an arrow reaches, so Down from the field does too when the open page is not in it.
	const goToList = () => {
		const page = found().find(({ identifier }) => identifier === marked()) ?? found().at(0);

		if (!page) return;

		if (page.identifier !== marked()) properties.onSelect(page.identifier);

		focus();
	};

	// Escape clears the words, wherever the focus is in the window.
	const isSearching = computed(() => search() !== "");

	effect(() => {
		if (isSearching()) cleanup(keymap.bind("escape", () => search.set(""), { when: "always" }));
	});

	let searchInput: InputRef | undefined;

	properties.ref({ focus, focusSearch: () => searchInput?.focus() });

	// The keys start at the open page, as a field would light up unasked.
	focus();

	return (
		<View class={classes().base()}>
			{/* The window's buttons stand here. In full screen it has no title bar to give the row its height. */}
			<TitleBar style={{ height: SIDE_TITLE_BAR_HEIGHT }} />
			<HistoryButtons steps={properties.history} takesKeys />
			<SearchField
				ref={(input) => (searchInput = input)}
				value={search()}
				label={t("settings.search.label")}
				placeholder={t("settings.search.placeholder")}
				clearLabel={t("settings.search.clear")}
				onChange={(text) => search.set(text)}
				onSubmit={openFirst}
				onDown={goToList}
			/>
			<Scroll class={classes().pages()}>
				<Tabs
					orientation="vertical"
					accessibilityLabel={t("settings.title")}
					class={classes().pagesContent()}
					onFocusIn={() => (hasKeyboard = true)}
					onFocusOut={() => (hasKeyboard = false)}
				>
					<Each of={found()} key={(page) => page.identifier}>
						{(page) => {
							const { identifier } = page();

							cleanup(() => elements.delete(identifier));

							return (
								<Tab
									ref={(element) => elements.set(identifier, element)}
									selected={identifier === marked()}
									// While a tab has the keyboard, NSH gives it to another one of the list only when that says so.
									focusable={identifier === marked() || undefined}
									class={classes().page()}
									onPress={() => properties.onSelect(identifier)}
								>
									<Icon glyph={page().icon} class={classes().pageIcon()} />
									<Text class={classes().pageTitle()}>{page().title()}</Text>
								</Tab>
							);
						}}
					</Each>
				</Tabs>
				{/* A screen reader announces what changes in a region that was there before. */}
				<View accessibilityLiveRegion="polite">
					<If when={found().length === 0}>
						<If
							when={emptyVariant() === "today"}
							else={
								<EmptyState
									place="list"
									glyph={searchIcon}
									title={t("emptyState.settings.title", { search: search().trim() })}
									actions={[{ label: t("emptyState.clear"), glyph: xIcon, symbol: "xmark", run: () => search.set("") }]}
								/>
							}
						>
							<Text class={classes().empty()}>{t("settings.search.empty", { search: search().trim() })}</Text>
						</If>
					</If>
				</View>
			</Scroll>
		</View>
	);
}
