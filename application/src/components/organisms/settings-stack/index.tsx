import type { SettingsPage } from "../../../settings/pages";

import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { chevronRightIcon, xIcon } from "@jade/icons";
import { cleanup, Scroll, Text } from "nsh";
import { Button, createNavStack, NavPage, NavStack } from "nsh/base";
import { t } from "nsh/i18n";

import { pathTo } from "../../../settings/pages";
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
	const find = (identifier?: string) => properties.pages.find((page) => page.identifier === identifier);
	const routesTo = (page?: string) => [LIST, ...pathTo(properties.pages, page).map(({ identifier }) => identifier)];
	const stack = createNavStack(routesTo(properties.page));

	// The open page is the navigation's, so that a link can change it too. The stack reports the system's way back, which
	// comes here again.
	cleanup(
		properties.onPage((page) => {
			if (stack.routes().at(-1) !== (page ?? LIST)) stack.setRoutes(routesTo(page));
		}),
	);

	const close = () => <IconButton icon={xIcon} label={t("settings.close")} onPress={properties.onClose} />;

	return (
		<NavStack
			state={stack}
			class={classes().base()}
			onChange={({ routes: [, ...pages] }) => properties.onPageChange(pages.at(-1))}
		>
			{(route) => (
				<NavPage
					title={find(route)?.title() ?? t("settings.title")}
					headerClass={classes().header()}
					headerRight={close()}
					ios={{ headerRightSystemItem: "close" }}
					class={classes().screen()}
				>
					<Scroll class={classes().content()} contentClass={classes().contentInside()}>
						{/* The page of a plugin that went away shows the list too. */}
						<If
							when={find(route)}
							else={
								<Each of={properties.pages.filter((page) => page.parent === undefined)} key={(page) => page.identifier}>
									{(page) => (
										<Button class={classes().page()} onPress={() => properties.onPageChange(page().identifier)}>
											<Icon glyph={page().icon} size={20} />
											<Text class={classes().pageTitle()}>{page().title()}</Text>
											<Icon glyph={chevronRightIcon} class={classes().pageArrow()} />
										</Button>
									)}
								</Each>
							}
						>
							{(page) => <SettingsSections sections={page().sections} onOpen={properties.onPageChange} />}
						</If>
					</Scroll>
				</NavPage>
			)}
		</NavStack>
	);
}
