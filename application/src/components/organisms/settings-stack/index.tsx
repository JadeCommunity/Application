import type { SettingsPage } from "../../../settings/pages";
import type { OpenedChoice } from "../../molecules/form-row";

import { Icon } from "@jade/components/icon";
import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { chevronRightIcon } from "@jade/icons";
import { cleanup, signal, untracked } from "nsh";
import { createNavStack, NavStack } from "nsh/base";
import { t } from "nsh/i18n";

import { findPage, pathTo } from "../../../settings/pages";
import { SheetPage } from "../../molecules/sheet-page";
import { isTextLarge } from "../../text-size";
import { SettingsForm } from "../settings-form";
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

/** The route of the page of a choice. It is no identifier of a page either, because those begin with a name. */
const CHOICE = "/";

/** The settings of a phone: the list of the pages, and the open one over it, with the way back of the system. */
export function SettingsStack(properties: SettingsStackProperties) {
	const classes = () => settingsStackClasses();
	const find = (identifier?: string) => findPage(properties.pages, identifier);
	const routesTo = (page?: string) => [LIST, ...pathTo(properties.pages, page).map(({ identifier }) => identifier)];
	const stack = createNavStack<string>(routesTo(properties.page));

	const choice = signal<OpenedChoice | undefined>(undefined);

	/** The page of the settings in front, under the page of a choice if that is open. */
	const pageOf = (routes: readonly string[]) => routes.findLast((route) => route !== CHOICE);

	const openChoice = (opened: OpenedChoice) => {
		choice.set(opened);
		stack.push(CHOICE);
	};

	// The open page is the navigation's, so that a link can change it too. The stack reports the system's way back, which
	// comes here again.
	cleanup(
		properties.onPage((page) => {
			if (pageOf(stack.routes()) !== (page ?? LIST)) stack.setRoutes(routesTo(page));
		}),
	);

	return (
		<NavStack
			state={stack}
			class={classes().base()}
			onChange={({ routes }) => properties.onPageChange(pageOf(routes) || undefined)}
		>
			{(route) => {
				// A page stays the one it was opened as, also while it leaves and another opens.
				const opened = route === CHOICE ? untracked(choice) : undefined;

				if (opened)
					return (
						<SheetPage
							title={opened.title()}
							closeLabel={t("settings.close")}
							isWhole={opened.isWhole}
							onClose={properties.onClose}
						>
							<opened.content />
						</SheetPage>
					);

				return (
					<SheetPage
						title={find(route)?.title() ?? t("settings.title")}
						closeLabel={t("settings.close")}
						onClose={properties.onClose}
					>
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
												// A long name in large text needs the room, or it would break in its middle.
												leading={isTextLarge() ? undefined : <Icon glyph={page().icon} size={20} />}
												trailing={<Icon glyph={chevronRightIcon} class={classes().arrow()} />}
												onPress={() => properties.onPageChange(page().identifier)}
											/>
										)}
									</Each>
								</SegmentedList>
							}
						>
							{(page) => (
								<SettingsForm sections={page().sections} onOpen={properties.onPageChange} onChoose={openChoice} />
							)}
						</If>
					</SheetPage>
				);
			}}
		</NavStack>
	);
}
