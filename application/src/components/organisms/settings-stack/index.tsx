import type { SettingsPage } from "../../../settings/pages";

import { Icon } from "@jade/components/icon";
import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { chevronRightIcon } from "@jade/icons";
import { cleanup } from "nsh";
import { createNavStack, NavStack } from "nsh/base";
import { t } from "nsh/i18n";

import { findPage, pathTo } from "../../../settings/pages";
import { SheetPage } from "../../molecules/sheet-page";
import { SettingsSections } from "../settings-sections";
import { settingsStackClasses } from "./classes";

type SettingsStackProperties = {
	pages: SettingsPage[];

	/** The identifier of the open page. The list of the pages is in front without it. */
	page?: string;

	onPageChange: (page?: string) => void;

	/** Calls `listener` with each page that the settings go to, until the function that it returns is called. */
	onPage: (listener: (page: string | undefined) => void) => () => void;

	onClose: () => void;
};

/** The route of the list. It is no identifier of a page, because those are not empty. */
const LIST = "";

/** The settings of a phone: the list of the pages, and the open one over it, with the way back of the system. */
export function SettingsStack(properties: SettingsStackProperties) {
	const classes = () => settingsStackClasses();
	const find = (identifier?: string) => findPage(properties.pages, identifier);
	const routesTo = (page?: string) => [LIST, ...pathTo(properties.pages, page).map(({ identifier }) => identifier)];
	const stack = createNavStack(routesTo(properties.page));

	// The open page is the navigation's, so that a link can change it too. The stack reports the system's way back, which
	// comes here again.
	cleanup(
		properties.onPage((page) => {
			if (stack.routes().at(-1) !== (page ?? LIST)) stack.setRoutes(routesTo(page));
		}),
	);

	return (
		<NavStack
			state={stack}
			class={classes().base()}
			onChange={({ routes: [, ...pages] }) => properties.onPageChange(pages.at(-1))}
		>
			{(route) => (
				<SheetPage
					title={find(route)?.title() ?? t("settings.title")}
					closeLabel={t("settings.close")}
					onClose={properties.onClose}
				>
					<If
						when={find(route)}
						else={
							<SegmentedList>
								<Each of={properties.pages.filter((page) => page.parent === undefined)} key={(page) => page.identifier}>
									{(page) => (
										<SegmentedListItem
											title={page().title()}
											leading={<Icon glyph={page().icon} size={20} />}
											trailing={<Icon glyph={chevronRightIcon} class={classes().arrow()} />}
											onPress={() => properties.onPageChange(page().identifier)}
										/>
									)}
								</Each>
							</SegmentedList>
						}
					>
						{(page) => <SettingsSections sections={page().sections} onOpen={properties.onPageChange} />}
					</If>
				</SheetPage>
			)}
		</NavStack>
	);
}
