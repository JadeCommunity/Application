import type { SettingsPage } from "../../../settings/pages";

import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { chevronRightIcon, xIcon } from "@jade/icons";
import { cleanup, Scroll, View } from "nsh";
import { createNavStack, NavPage, NavStack } from "nsh/base";
import { t } from "nsh/i18n";

import { findPage, pathTo } from "../../../settings/pages";
import { closeItem, HAS_SYSTEM_BUTTONS } from "../../header-items";
import { createSoftEdges, HAS_SOFT_EDGES } from "../../soft-edges";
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

	/** The button of Android. That of iOS is one of the system. */
	const close = () =>
		HAS_SYSTEM_BUTTONS ? undefined : (
			<IconButton icon={xIcon} label={t("settings.close")} onPress={properties.onClose} />
		);

	return (
		<NavStack
			state={stack}
			class={classes().base()}
			onChange={({ routes: [, ...pages] }) => properties.onPageChange(pages.at(-1))}
		>
			{(route) => {
				const edges = createSoftEdges();

				return (
					<NavPage
						title={find(route)?.title() ?? t("settings.title")}
						headerTransparent
						headerRight={close()}
						ios={{ headerRightItems: [closeItem(t("settings.close"), properties.onClose)] }}
						class={classes().screen()}
					>
						<Scroll ref={edges.keep} class={classes().content()} contentClass={classes().contentInside()}>
							<If
								when={find(route)}
								else={
									<SegmentedList>
										<Each
											of={properties.pages.filter((page) => page.parent === undefined)}
											key={(page) => page.identifier}
										>
											{(page) => (
												<SegmentedListItem
													title={page().title()}
													leading={<Icon glyph={page().icon} size={20} />}
													trailing={<Icon glyph={chevronRightIcon} class={classes().pageArrow()} />}
													onPress={() => properties.onPageChange(page().identifier)}
												/>
											)}
										</Each>
									</SegmentedList>
								}
							>
								{(page) => <SettingsSections sections={page().sections} onOpen={properties.onPageChange} />}
							</If>
						</Scroll>
						<If when={HAS_SOFT_EDGES}>
							<View ios={edges.over("top")} class={classes().header()} style={{ pointerEvents: "none" }} />
						</If>
					</NavPage>
				);
			}}
		</NavStack>
	);
}
