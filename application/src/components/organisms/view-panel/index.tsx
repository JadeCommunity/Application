import type { SessionPanel } from "../../../navigation/panels";
import type { Session } from "../../../sessions/session";
import type { SessionView } from "../../../views/registry";

import { Icon } from "@jade/components/icon";
import { panelRightIcon } from "@jade/icons";
import { Text, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { tabTitle } from "../../../navigation/panels";
import { EmptyPage } from "../../molecules/empty-state";
import { emptyVariant } from "../../molecules/empty-state/variant";
import { MissingView } from "../../molecules/missing-view";
import { viewPanelClasses } from "./classes";

type ViewPanelProperties = {
	session: Session;
	panel: SessionPanel;

	/** Whether the session is the open one. The views of the others stay as they are, out of sight. */
	shown: boolean;

	/** Every view, and those that the session can open. */
	views: readonly SessionView[];
	offered: readonly SessionView[];

	onOpen: (view: SessionView) => void;
};

/** The views that are open for a session, with that of the tab in front in sight. Without tabs it lists the views. */
export function ViewPanel(properties: ViewPanelProperties) {
	const classes = () => viewPanelClasses({ shown: properties.shown });

	const drawChoices = () => (
		<View class={classes().choices()}>
			<Each of={properties.offered}>
				{(view) => (
					<Button class={classes().choice()} onPress={() => properties.onOpen(view())}>
						<Icon glyph={view().icon} />
						<Text class={classes().choiceTitle()}>{view().title()}</Text>
					</Button>
				)}
			</Each>
		</View>
	);

	return (
		<View class={classes().base()} accessibilityElementsHidden={!properties.shown}>
			<Each of={properties.panel.tabs} key={(tab) => tab.identifier}>
				{(tab) => {
					// One view or none, as a list, so that a view that is registered again is drawn again.
					const inFront = () => tab().identifier === properties.panel.selected;
					const views = () => properties.views.filter((view) => view.identifier === tab().view);

					return (
						<View
							role="tabpanel"
							accessibilityLabel={tabTitle(tab(), views()[0])}
							accessibilityElementsHidden={!inFront()}
							class={viewPanelClasses({ inFront: inFront() }).view()}
						>
							<Each of={views()}>
								{(view) => {
									const { content: Content } = view();

									return <Content session={properties.session} />;
								}}
							</Each>
							<If when={views().length === 0}>
								<If when={emptyVariant() === "today"} else={<MissingView />}>
									<View class={classes().message()}>
										<Text class={classes().messageText()}>{t("viewPanel.missing")}</Text>
									</View>
								</If>
							</If>
						</View>
					);
				}}
			</Each>
			<If when={properties.panel.tabs.length === 0}>
				<If
					when={emptyVariant() === "today"}
					else={
						<EmptyPage
							glyph={panelRightIcon}
							title={t("emptyState.choose.title")}
							text={t("emptyState.choose.text")}
							before={[t("emptyState.rail.chosen")]}
						>
							{drawChoices()}
						</EmptyPage>
					}
				>
					<View class={classes().message()}>
						<Text class={classes().messageText()}>{t("viewPanel.choose")}</Text>
						{drawChoices()}
					</View>
				</If>
			</If>
		</View>
	);
}
