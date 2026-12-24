import type { SettingsPage } from "../../../settings/pages";
import type { ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { SearchField } from "@jade/components/search-field";
import { cleanup, computed, effect, keymap, Scroll, signal, Text, View } from "nsh";
import { Tab, Tabs, TitleBar } from "nsh/base";
import { t } from "nsh/i18n";

import { pathTo } from "../../../settings/pages";
import { findPages } from "../../../settings/search";
import { SIDE_TITLE_BAR_HEIGHT } from "../../molecules/panel-header/measures";
import { settingsNavigationClasses } from "./classes";

type SettingsNavigationProperties = {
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
	const elements = new Map<string, ViewRef>();

	/** The page to mark in the list: the open one, or the one that leads to it when the list has only that. */
	const marked = computed(() => {
		const path = pathTo(properties.pages, properties.selected);

		return path.findLast((page) => found().includes(page))?.identifier;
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

		elements.get(page.identifier)?.focus();
	};

	// Escape clears the words, wherever the focus is in the window.
	const isSearching = computed(() => search() !== "");

	effect(() => {
		if (isSearching()) cleanup(keymap.bind("escape", () => search.set(""), { when: "always" }));
	});

	// The keys start at the open page, as a field would light up unasked.
	queueMicrotask(() => elements.get(marked() ?? "")?.focus());

	return (
		<View class={classes().base()}>
			{/* The window's buttons stand here. In full screen it has no title bar to give the row its height. */}
			<TitleBar style={{ height: SIDE_TITLE_BAR_HEIGHT }} />
			<SearchField
				value={search()}
				label={t("settings.search.label")}
				placeholder={t("settings.search.placeholder")}
				clearLabel={t("settings.search.clear")}
				onChange={(text) => search.set(text)}
				onSubmit={openFirst}
				onDown={goToList}
			/>
			<Scroll class={classes().pages()}>
				<Tabs orientation="vertical" accessibilityLabel={t("settings.title")} class={classes().pagesContent()}>
					<Each of={found()} key={(page) => page.identifier}>
						{(page) => {
							const { identifier } = page();

							cleanup(() => elements.delete(identifier));

							return (
								<Tab
									ref={(element) => elements.set(identifier, element)}
									selected={identifier === marked()}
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
						<Text class={classes().empty()}>{t("settings.search.empty", { search: search().trim() })}</Text>
					</If>
				</View>
			</Scroll>
		</View>
	);
}
