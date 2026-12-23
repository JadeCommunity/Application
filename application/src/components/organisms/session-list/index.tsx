import type { Session, SessionState } from "../../../sessions/session";

import { IconButton } from "@jade/components/icon-button";
import { SearchField } from "@jade/components/search-field";
import { plusIcon, settings2Icon } from "@jade/icons";
import { Scroll, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { SessionRow } from "../../molecules/session-row";
import { sessionListClasses } from "./classes";

type SessionListProperties = {
	sessions: Session[];

	/** The identifier of the open session, if one is open. */
	selected?: string;

	search: string;
	onSearch: (text: string) => void;
	onSelect: (identifier: string) => void;

	/** Whether a new session can start now. */
	canStartSession: boolean;
	onNewSession: () => void;

	onOpenSettings: () => void;
};

const GROUPS: SessionState[] = ["waiting", "working", "settled"];

/** The screen of the sessions. The layout that shows it draws the title above it. */
export function SessionList(properties: SessionListProperties) {
	const classes = () => sessionListClasses();
	const groups = () =>
		GROUPS.flatMap((state) => {
			const sessions = properties.sessions.filter((session) => session.state === state);

			return sessions.length === 0 ? [] : [{ state, sessions }];
		});

	const emptyText = () => {
		const search = properties.search.trim();

		return search === "" ? t("sessionList.empty") : t("sessionList.search.empty", { search });
	};

	return (
		<View class={classes().base()}>
			<View class={classes().tools()}>
				<SearchField
					value={properties.search}
					label={t("sessionList.search.label")}
					placeholder={t("sessionList.search.placeholder")}
					clearLabel={t("sessionList.search.clear")}
					class={classes().search()}
					onChange={properties.onSearch}
				/>
				<IconButton
					icon={plusIcon}
					label={t("sessionList.newSession")}
					disabled={!properties.canStartSession}
					onPress={properties.onNewSession}
				/>
			</View>
			<Scroll fadingEdgeLength={12} class={classes().sessions()} contentClass={classes().sessionsContent()}>
				<Each of={groups()} key={(group) => group.state}>
					{(group) => (
						<View class={classes().group()}>
							<Text role="header" accessibilityLevel={2} class={classes().groupLabel()}>
								{t(`sessionList.groups.${group().state}`)}
							</Text>
							<Each of={group().sessions} key={(session) => session.identifier}>
								{(session) => (
									<SessionRow
										session={session()}
										selected={session().identifier === properties.selected}
										onPress={() => properties.onSelect(session().identifier)}
									/>
								)}
							</Each>
						</View>
					)}
				</Each>
				{/* A screen reader announces what changes in a region that was there before. */}
				<View accessibilityLiveRegion="polite">
					<If when={groups().length === 0}>
						<Text class={classes().empty()}>{emptyText()}</Text>
					</If>
				</View>
			</Scroll>
			<View class={classes().footer()}>
				<IconButton
					icon={settings2Icon}
					label={t("sessionList.settings")}
					tooltipPlacement="top"
					tooltipAlign="start"
					onPress={properties.onOpenSettings}
				/>
			</View>
		</View>
	);
}
