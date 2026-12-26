import type { Session } from "../../../sessions/session";
import type { SessionView } from "../../../views/registry";
import type { NavStackState } from "nsh/base";

import { Icon } from "@jade/components/icon";
import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { chevronRightIcon } from "@jade/icons";
import { platform, Text, View } from "nsh";
import { createNavStack, NavStack } from "nsh/base";
import { t } from "nsh/i18n";

import { LastingDialog } from "../../atoms/lasting-dialog";
import { emptyVariant } from "../../molecules/empty-state/variant";
import { MissingView } from "../../molecules/missing-view";
import { SheetPage } from "../../molecules/sheet-page";
import { viewSheetClasses } from "./classes";

type ViewSheetProperties = {
	open: boolean;

	/** The session that the views are for. There is none behind a new one. */
	session?: Session;

	/** The views that it can open. */
	views: readonly SessionView[];

	onClose: () => void;
};

type ViewStackProperties = Omit<ViewSheetProperties, "open" | "session"> & {
	session: Session;

	/** The pages of the sheet, with the list at the bottom. */
	stack: NavStackState<string>;
};

/** The route of the list. It is no identifier of a view, because those are not empty. */
const LIST = "";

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

		return <ViewStack session={session} stack={stack} views={properties.views} onClose={properties.onClose} />;
	};

	return (
		<LastingDialog
			open={properties.open}
			animation="slide"
			presentation="pageSheet"
			grabber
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
			{(route) => (
				<SheetPage
					title={find(route).at(0)?.title() ?? t("viewPanel.tabs")}
					closeLabel={t("viewPanel.hide")}
					onClose={properties.onClose}
					isWhole={route !== LIST}
					fillsPage={find(route).at(0)?.fillsPage}
				>
					<If when={route !== LIST} else={list()}>
						{/* One view or none, as a list, so that a view that is registered again is drawn again. */}
						<Each of={find(route)}>
							{(view) => {
								const { content: Content } = view();

								return <Content session={properties.session} />;
							}}
						</Each>
						<If when={find(route).length === 0}>
							<If when={emptyVariant() === "today"} else={<MissingView />}>
								<View class={classes().message()}>
									<Text class={classes().messageText()}>{t("viewPanel.missing")}</Text>
								</View>
							</If>
						</If>
					</If>
				</SheetPage>
			)}
		</NavStack>
	);
}
