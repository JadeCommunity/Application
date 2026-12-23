import type { SettingsPage } from "../../../settings/pages";
import type { ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { SearchField } from "@jade/components/search-field";
import { cleanup, computed, effect, keymap, Scroll, signal, Text, View } from "nsh";
import { Tab, Tabs } from "nsh/base";
import { t } from "nsh/i18n";

import { findPages } from "../../../settings/search";
import { PANEL_HEADER_HEIGHT } from "../../molecules/panel-header/measures";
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

	const openFirst = () => {
		const [first] = found();

		if (first && search().trim() !== "") properties.onSelect(first.identifier);
	};

	// The list opens the page that an arrow reaches, so Down from the field does too when the open page is not in it.
	const goToList = () => {
		const page = found().find(({ identifier }) => identifier === properties.selected) ?? found().at(0);

		if (!page) return;

		if (page.identifier !== properties.selected) properties.onSelect(page.identifier);

		elements.get(page.identifier)?.focus();
	};

	// Escape clears the words before it closes the settings, wherever the focus is in them.
	const isSearching = computed(() => search() !== "");

	effect(() => {
		if (isSearching()) cleanup(keymap.bind("escape", () => search.set(""), { when: "always" }));
	});

	// NSH gives the focus to the first control of a dialog, which is the field. The open page takes it before it shows, so
	// that no field lights up unasked.
	queueMicrotask(() => elements.get(properties.selected)?.focus());

	return (
		<View class={classes().base()}>
			<Text
				role="header"
				class={classes().title()}
				style={{ height: PANEL_HEADER_HEIGHT, lineHeight: PANEL_HEADER_HEIGHT }}
			>
				{t("settings.title")}
			</Text>
			<SearchField
				value={search()}
				label={t("settings.search.label")}
				placeholder={t("settings.search.placeholder")}
				clearLabel={t("settings.search.clear")}
				class={classes().search()}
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
									selected={identifier === properties.selected}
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
