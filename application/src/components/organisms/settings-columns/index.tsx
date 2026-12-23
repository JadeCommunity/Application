import type { SettingsPage } from "../../../settings/pages";

import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { Path } from "@jade/components/path";
import { xIcon } from "@jade/icons";
import { Scroll, Text, View } from "nsh";
import { Tab, Tabs } from "nsh/base";
import { t } from "nsh/i18n";

import { SettingsSections } from "../settings-sections";
import { settingsColumnsClasses } from "./classes";

type SettingsColumnsProperties = {
	pages: SettingsPage[];

	/** The identifier of the open page. The first one is open without it. */
	page?: string;

	onPageChange: (page?: string) => void;
	onClose: () => void;
};

/** The settings of a desktop window: the pages at the left and the open one at the right (D-0107). */
export function SettingsColumns(properties: SettingsColumnsProperties) {
	const classes = () => settingsColumnsClasses();
	const open = () => properties.pages.find((page) => page.identifier === properties.page) ?? properties.pages[0];

	return (
		<View class={classes().base()}>
			<View class={classes().navigation()}>
				<Text role="header" class={classes().title()}>
					{t("settings.title")}
				</Text>
				<Scroll class={classes().pages()}>
					<Tabs orientation="vertical" accessibilityLabel={t("settings.title")} class={classes().pagesContent()}>
						<Each of={properties.pages} key={(page) => page.identifier}>
							{(page) => (
								<Tab
									selected={page() === open()}
									class={classes().page()}
									onPress={() => properties.onPageChange(page().identifier)}
								>
									<Icon glyph={page().icon} class={classes().pageIcon()} />
									<Text class={classes().pageTitle()}>{page().title()}</Text>
								</Tab>
							)}
						</Each>
					</Tabs>
				</Scroll>
			</View>
			<View class={classes().panelRegion()}>
				<View role="tabpanel" accessibilityLabel={open().title()} class={classes().panel()}>
					<View class={classes().header()}>
						<View accessible role="header" accessibilityLabel={open().title()} class={classes().path()}>
							<Path parent={t("settings.title")} title={open().title()} />
						</View>
						<IconButton
							icon={xIcon}
							label={t("settings.close")}
							class={classes().close()}
							onPress={properties.onClose}
						/>
					</View>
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
