import type { SettingsPage } from "../../../settings/pages";
import type { ViewRef } from "nsh";

import { Breadcrumb } from "@jade/components/breadcrumb";
import { IconButton } from "@jade/components/icon-button";
import { arrowLeftIcon } from "@jade/icons";
import { inputModality, Scroll, View } from "nsh";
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

	onPageChange: (page?: string) => void;
};

/**
 * The settings in their window on a desktop: the pages at the left and the open one at the right (D-0107). It draws what
 * the title bar would, with the window's buttons above the pages.
 */
export function SettingsColumns(properties: SettingsColumnsProperties) {
	const classes = () => settingsColumnsClasses();
	const open = () => properties.pages.find((page) => page.identifier === properties.page) ?? properties.pages[0];
	const parent = () => pathTo(properties.pages, open().identifier).at(-2);
	const links = new Map<string, ViewRef>();
	let backButton: ViewRef | undefined;

	// What the keyboard pressed goes away with its page, so the keyboard moves on to what leads back.
	const openLink = (page: string) => {
		properties.onPageChange(page);

		if (inputModality() === "keyboard") queueMicrotask(() => backButton?.focus());
	};

	const goBack = (page: SettingsPage) => {
		const left = open().identifier;
		properties.onPageChange(page.identifier);

		if (inputModality() === "keyboard") queueMicrotask(() => links.get(left)?.focus());
	};

	return (
		<View testID="settings" class={classes().base()}>
			<SettingsNavigation pages={properties.pages} selected={open().identifier} onSelect={properties.onPageChange} />
			<View class={classes().panelRegion()}>
				<View role="tabpanel" accessibilityLabel={open().title()} class={classes().panel()}>
					<PanelHeader>
						<If when={parent()}>
							{(page) => (
								<IconButton
									ref={(button) => (backButton = button)}
									icon={arrowLeftIcon}
									label={t("settings.back", { page: page().title() })}
									tooltipAlign="start"
									onPress={() => goBack(page())}
								/>
							)}
						</If>
						<Breadcrumb
							parts={[
								{ identifier: "parent", title: parent()?.title() ?? t("settings.title") },
								{ identifier: "page", title: open().title() },
							]}
							label={t("breadcrumb.label")}
							moreLabel={t("breadcrumb.more")}
							class={classes().path({ hasParent: parent() !== undefined })}
						/>
					</PanelHeader>
					<Each of={[open()]} key={(page) => page.identifier}>
						{(page) => (
							<Scroll class={classes().content()} contentClass={classes().contentInside()}>
								<SettingsSections
									sections={page().sections}
									onOpen={openLink}
									linkRef={(link, element) => links.set(link, element)}
								/>
							</Scroll>
						)}
					</Each>
				</View>
			</View>
		</View>
	);
}
