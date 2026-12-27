import type { Session } from "../../../sessions/session";
import type { ViewPage } from "../../../views/pages";
import type { SessionView } from "../../../views/registry";
import type { NavStackState } from "nsh/base";

import { Icon } from "@jade/components/icon";
import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { chevronRightIcon } from "@jade/icons";
import { effect, platform, untracked, View } from "nsh";
import { createNavStack, NavStack } from "nsh/base";
import { t } from "nsh/i18n";

import { ViewPagesContext } from "../../../views/pages";
import { LastingDialog } from "../../atoms/lasting-dialog";
import { MissingView } from "../../molecules/missing-view";
import { SheetPage } from "../../molecules/sheet-page";
import { viewSheetClasses } from "./classes";

type ViewSheetProperties = {
	open: boolean;

	/** The session that the views are for. There is none behind a new one. */
	session?: Session;

	/** The views that it can open. */
	views: readonly SessionView[];

	/** The one that the person asked for by something in it. The list is under it, as after a press there. */
	wanted?: string;

	onClose: () => void;
};

type ViewStackProperties = Omit<ViewSheetProperties, "session"> & {
	session: Session;

	/** The pages of the sheet, with the list at the bottom. */
	stack: NavStackState<string>;
};

/** The route of the list. It is no identifier of a view, because those are not empty. */
const LIST = "";

/** What the route of a page that a view opened begins with. No identifier of a view does. */
const PAGE = ":page/";

/**
 * The views of a phone in a sheet: the list of all that the session can open, and the open one over it, with the way back
 * of the system. It starts at the list each time, also with one view alone, so that the person sees what there is.
 */
export function ViewSheet(properties: ViewSheetProperties) {
	const classes = () => viewSheetClasses();
	let stack: NavStackState<string> | undefined;

	/** The dialog of Android takes the way back of the system before the pages in it do. */
	const goBack = () => {
		if (stack && stack.routes().length > 1) return stack.pop();

		properties.onClose();
	};

	const drawStack = (session: Session) => {
		stack = createNavStack([LIST]);

		return (
			<ViewStack
				open={properties.open}
				session={session}
				stack={stack}
				views={properties.views}
				wanted={properties.wanted}
				onClose={properties.onClose}
			/>
		);
	};

	return (
		<LastingDialog
			open={properties.open}
			animation="slide"
			presentation="pageSheet"
			closeOnEscape={platform.os === "ios"}
			accessibilityLabel={t("viewPanel.tabs")}
			class={classes().base()}
			onCancel={() => {
				if (platform.os !== "ios") goBack();
			}}
			onOpenChange={({ open }) => {
				if (!open) properties.onClose();
			}}
		>
			<Each of={[properties.session].filter((session) => session !== undefined)} key={({ identifier }) => identifier}>
				{(session) => drawStack(session())}
			</Each>
		</LastingDialog>
	);
}

function ViewStack(properties: ViewStackProperties) {
	const classes = () => viewSheetClasses();
	const pages = new Map<string, ViewPage>();

	effect(() => {
		const { wanted } = properties;

		if (wanted === undefined || !properties.open) return;

		untracked(() => {
			if (!properties.stack.routes().includes(wanted)) properties.stack.push(wanted);
		});
	});

	const openPage = (page: ViewPage) => {
		const route = `${PAGE}${pages.size}`;

		pages.set(route, page);
		properties.stack.push(route);
	};

	const find = (identifier: string) => properties.views.filter((view) => view.identifier === identifier);

	const list = () => (
		<SegmentedList>
			<Each of={properties.views} key={(view) => view.identifier}>
				{(view) => {
					const status = () => view().status?.(properties.session);

					return (
						<SegmentedListItem
							title={view().title()}
							detail={status()?.text}
							leading={<Icon glyph={view().icon} size={20} />}
							trailing={
								<View class={classes().end()}>
									<If when={status()?.isWaiting}>
										<View class={classes().waiting()} />
									</If>
									<Icon glyph={chevronRightIcon} class={classes().arrow()} />
								</View>
							}
							onPress={() => properties.stack.push(view().identifier)}
						/>
					);
				}}
			</Each>
		</SegmentedList>
	);

	return (
		<NavStack state={properties.stack} class={classes().base()}>
			{(route) => {
				const page = pages.get(route);

				if (page)
					return (
						<SheetPage
							title={page.title}
							closeLabel={t("viewSheet.close")}
							onClose={properties.onClose}
							isWhole
							fillsPage
						>
							{page.content()}
						</SheetPage>
					);

				return (
					<SheetPage
						title={find(route).at(0)?.title() ?? t("viewPanel.tabs")}
						closeLabel={t("viewSheet.close")}
						onClose={properties.onClose}
						isWhole={route !== LIST}
						fillsPage={find(route).at(0)?.fillsPage}
					>
						<If when={route !== LIST} else={list()}>
							{/* One view or none, as a list, so that a view that is registered again is drawn again. */}
							<Each of={find(route)}>
								{(view) => {
									const { content: Content } = view();

									return (
										<ViewPagesContext.Provider value={openPage}>
											<Content session={properties.session} isShown={properties.open} />
										</ViewPagesContext.Provider>
									);
								}}
							</Each>
							<If when={find(route).length === 0}>
								<MissingView />
							</If>
						</If>
					</SheetPage>
				);
			}}
		</NavStack>
	);
}
