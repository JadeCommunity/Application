import type { SettingsPage } from "../../../settings/pages";

import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { chevronRightIcon, xIcon } from "@jade/icons";
import { effect, Scroll, Text } from "nsh";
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
	onClose: () => void;
};

/** The route of the list. It is no identifier of a page, because those are not empty. */
const LIST = "";

/** The settings of a phone: the list of the pages, and the open one over it, with the way back of the system. */
export function SettingsStack(properties: SettingsStackProperties) {
	const classes = () => settingsStackClasses();
	const find = (identifier?: string) => properties.pages.find((page) => page.identifier === identifier);
	const routes = () => [LIST, ...pathTo(properties.pages, properties.page).map((page) => page.identifier)];
	const stack = createNavStack(routes());

	// The open page is the navigation's, so that a link can change it too. The stack only reports the system's way back.
	effect(() => stack.setRoutes(routes()));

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
						<If
							when={route === LIST}
							else={
								<If when={find(route)}>
									{(page) => <SettingsSections sections={page().sections} onOpen={properties.onPageChange} />}
								</If>
							}
						>
							<Each of={properties.pages.filter((page) => page.parent === undefined)} key={(page) => page.identifier}>
								{(page) => (
									<Button class={classes().page()} onPress={() => properties.onPageChange(page().identifier)}>
										<Icon glyph={page().icon} size={20} />
										<Text class={classes().pageTitle()}>{page().title()}</Text>
										<Icon glyph={chevronRightIcon} class={classes().pageArrow()} />
									</Button>
								)}
							</Each>
						</If>
					</Scroll>
				</NavPage>
			)}
		</NavStack>
	);
}
