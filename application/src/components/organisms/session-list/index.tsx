import type { NewSession } from "../../../sessions/drafts";
import type { Session, UnstartedSession } from "../../../sessions/session";

import { IconButton } from "@jade/components/icon-button";
import { SearchField } from "@jade/components/search-field";
import { plusIcon, settingsIcon } from "@jade/icons";
import { computed, Scroll, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { holdsWords } from "../../../search";
import { isWritten } from "../../../sessions/drafts";
import { groupSessions } from "../../../sessions/groups";
import { sessionText } from "../../../sessions/state";
import { SessionRow } from "../../molecules/session-row";
import { sessionListClasses } from "./classes";

type SessionListProperties = {
	sessions: Session[];

	/** The identifier of the open session, if one is open. */
	selected?: string;

	/** Whether the person wrote a text for a session and did not send it. */
	hasDraft: (identifier: string) => boolean;

	/** The session that waits for its first message, if there is one. It has a row above the others. */
	newSession?: NewSession;

	/** Whether that one is open, in front of the others. */
	newSessionOpen: boolean;

	onSelectNewSession: () => void;

	search: string;
	onSearch: (text: string) => void;
	onSelect: (identifier: string) => void;

	/** Whether a new session can start now. */
	canStartSession: boolean;

	/** The button for a new session was pressed. */
	onNewSession: () => void;

	onOpenSettings: () => void;
};

/** The screen of the sessions. The layout that shows it draws the title above it. */
export function SessionList(properties: SessionListProperties) {
	const classes = () => sessionListClasses();
	const groups = () => groupSessions(properties.sessions);

	// They stay the same while the person writes the text.
	const newSettings = computed(() => properties.newSession?.settings);
	const unstarted = (): UnstartedSession | undefined => {
		const settings = newSettings();

		if (!settings) return undefined;

		const session = { ...settings, title: t("newSession.title") };

		return holdsWords(sessionText(session), properties.search) ? session : undefined;
	};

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
				<If when={unstarted()}>
					{(session) => (
						<View class={classes().newSession()}>
							<SessionRow
								session={session()}
								selected={properties.newSessionOpen}
								hasDraft={isWritten(properties.newSession?.prompt ?? "")}
								onPress={properties.onSelectNewSession}
							/>
						</View>
					)}
				</If>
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
										hasDraft={properties.hasDraft(session().identifier)}
										onPress={() => properties.onSelect(session().identifier)}
									/>
								)}
							</Each>
						</View>
					)}
				</Each>
				{/* A screen reader announces what changes in a region that was there before. */}
				<View accessibilityLiveRegion="polite">
					<If when={groups().length === 0 && !unstarted()}>
						<Text class={classes().empty()}>{emptyText()}</Text>
					</If>
				</View>
			</Scroll>
			<View class={classes().footer()}>
				<IconButton
					icon={settingsIcon}
					label={t("sessionList.settings")}
					tooltipPlacement="top"
					tooltipAlign="start"
					onPress={properties.onOpenSettings}
				/>
			</View>
		</View>
	);
}
