import type { SettingsPage } from "../../../settings/pages";

import { Path } from "@jade/components/path";
import { Scroll, View } from "nsh";
import { t } from "nsh/i18n";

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

	return (
		<View testID="settings" class={classes().base()}>
			<SettingsNavigation pages={properties.pages} selected={open().identifier} onSelect={properties.onPageChange} />
			<View class={classes().panelRegion()}>
				<View role="tabpanel" accessibilityLabel={open().title()} class={classes().panel()}>
					<PanelHeader>
						<View accessible role="header" accessibilityLabel={open().title()} class={classes().path()}>
							<Path parent={t("settings.title")} title={open().title()} />
						</View>
					</PanelHeader>
					<Each of={[open()]} key={(page) => page.identifier}>
						{(page) => (
							<Scroll class={classes().content()} contentClass={classes().contentInside()}>
								<SettingsSections sections={page().sections} />
							</Scroll>
						)}
					</Each>
				</View>
			</View>
		</View>
	);
}
