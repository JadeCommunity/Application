import type { SettingsTools } from "../../../menu/application-menu";
import type { SettingsPage } from "../../../settings/pages";
import type { SettingsHistory } from "../../../settings/settings-history";
import type { SettingsNavigationRef } from "../settings-navigation";
import type { ViewRef } from "nsh";

import { Breadcrumb } from "@jade/components/breadcrumb";
import { effect, inputModality, Scroll, untracked, View } from "nsh";
import { t } from "nsh/i18n";

import { pathTo } from "../../../settings/pages";
import { PanelHeader } from "../../molecules/panel-header";
import { SettingsNavigation } from "../settings-navigation";
import { SettingsSections } from "../settings-sections";
import { settingsColumnsClasses } from "./classes";

type SettingsColumnsProperties = {
	pages: SettingsPage[];

	/** The identifier of the open page. The first one is open without it. */
	page?: string;

	/** The pages that the window showed, which its buttons go through. */
	history: SettingsHistory;

	onPageChange: (page?: string) => void;

	/** Gives what the menu of the application does in this window. */
	onTools?: (tools: SettingsTools) => void;
};

/**
 * The settings in their window on a desktop: the pages at the left and the open one at the right (D-0107). It draws what
 * the title bar would, with the window's buttons above the pages, and the way back beside them.
 */
export function SettingsColumns(properties: SettingsColumnsProperties) {
	const classes = () => settingsColumnsClasses();
	const open = () => properties.pages.find((page) => page.identifier === properties.page) ?? properties.pages[0];
	const path = () => pathTo(properties.pages, open().identifier);

	/** The rows of the open page that lead to others, and the links of its path, by their page. */
	const rows = new Map<string, ViewRef>();
	const pathLinks = new Map<string, ViewRef>();
	let list: SettingsNavigationRef | undefined;

	properties.onTools?.({ history: properties.history, focusSearch: () => list?.focusSearch() });

	const parts = () => [
		// The settings have no page of their own to go back to.
		{ identifier: "", title: t("settings.title") },
		...path().map(({ identifier, title }) => ({
			identifier,
			title: title(),
			onPress: () => properties.history.goUp(identifier),
			ref: (link: ViewRef) => void pathLinks.set(identifier, link),
		})),
	];

	let hasKeyboard = false;
	let shown = open().identifier;

	// What has the keyboard in a page goes away with that. The keyboard moves on to the row that leads there again, or to
	// the link that leads back up, or to the page in the list.
	effect(() => {
		const { identifier } = open();

		if (identifier === shown) return;

		const left = shown;
		shown = identifier;

		if (!hasKeyboard || untracked(inputModality) !== "keyboard") return;

		const parent = untracked(path).at(-2)?.identifier ?? "";
		queueMicrotask(() => (rows.get(left) ?? pathLinks.get(parent) ?? list)?.focus());
	});

	return (
		<View
			testID="settings"
			class={classes().base()}
			onAuxClick={({ button }) => {
				if (button === "back" || button === "forward") properties.history.take(button);
			}}
		>
			<SettingsNavigation
				ref={(element) => (list = element)}
				history={properties.history}
				pages={properties.pages}
				selected={open().identifier}
				onSelect={properties.onPageChange}
			/>
			<View class={classes().panelRegion()}>
				<View
					role="tabpanel"
					accessibilityLabel={open().title()}
					class={classes().panel()}
					onFocusIn={() => (hasKeyboard = true)}
					onFocusOut={() => (hasKeyboard = false)}
				>
					<PanelHeader>
						<Breadcrumb
							parts={parts()}
							label={t("breadcrumb.label")}
							moreLabel={t("breadcrumb.more")}
							class={classes().path()}
						/>
					</PanelHeader>
					<Each of={[open()]} key={(page) => page.identifier}>
						{(page) => {
							const current = untracked(properties.history.current);
							const place = current?.page === page().identifier ? current : undefined;

							rows.clear();

							return (
								<Scroll
									contentOffset={{ y: place?.offset ?? 0 }}
									class={classes().content()}
									contentClass={classes().contentInside()}
									onScroll={({ offset }) => {
										if (place) place.offset = offset.y;
									}}
								>
									<SettingsSections
										sections={page().sections}
										onOpen={properties.onPageChange}
										linkRef={(link, element) => rows.set(link, element)}
									/>
								</Scroll>
							);
						}}
					</Each>
				</View>
			</View>
		</View>
	);
}
