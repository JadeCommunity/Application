import type { SettingsPage } from "../../../settings/pages";

import { Icon } from "@jade/components/icon";
import { Scroll, Text, View } from "nsh";
import { Tab, Tabs } from "nsh/base";
import { t } from "nsh/i18n";

import { settingsNavigationClasses } from "./classes";

type SettingsNavigationProperties = {
	pages: readonly SettingsPage[];

	/** The identifier of the open page. */
	selected: string;

	onSelect: (page: string) => void;
};

/** The column beside a page of the settings, with the list of the pages. */
export function SettingsNavigation(properties: SettingsNavigationProperties) {
	const classes = () => settingsNavigationClasses();

	return (
		<View class={classes().base()}>
			<Text role="header" class={classes().title()}>
				{t("settings.title")}
			</Text>
			<Scroll class={classes().pages()}>
				<Tabs orientation="vertical" accessibilityLabel={t("settings.title")} class={classes().pagesContent()}>
					<Each of={properties.pages} key={(page) => page.identifier}>
						{(page) => (
							<Tab
								selected={page().identifier === properties.selected}
								class={classes().page()}
								onPress={() => properties.onSelect(page().identifier)}
							>
								<Icon glyph={page().icon} class={classes().pageIcon()} />
								<Text class={classes().pageTitle()}>{page().title()}</Text>
							</Tab>
						)}
					</Each>
				</Tabs>
			</Scroll>
		</View>
	);
}
