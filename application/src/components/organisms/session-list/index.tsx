import type { NewSession } from "../../../sessions/drafts";
import type { SessionGroup } from "../../../sessions/groups";
import type { Session, SessionState, Settling, UnstartedSession } from "../../../sessions/session";
import type { Accessor, ViewRef } from "nsh";

import { IconButton } from "@jade/components/icon-button";
import { SearchField } from "@jade/components/search-field";
import { plusIcon, settingsIcon } from "@jade/icons";
import { announce, batch, cleanup, computed, effect, reduceMotion, Scroll, signal, Text, untracked, View } from "nsh";
import { t } from "nsh/i18n";

import { commandKeys } from "../../../commands/registry";
import { holdsWords } from "../../../search";
import { isWritten } from "../../../sessions/drafts";
import { groupSessions } from "../../../sessions/groups";
import { sessionText } from "../../../sessions/state";
import { FoldingGroup } from "../../molecules/folding-group";
import { SessionRow } from "../../molecules/session-row";
import { fadeWithLessMotion } from "../../motion";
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

	/** Whether the group of the settled sessions is open. While it is folded, its heading alone shows. */
	settledOpen: boolean;
	onSettledOpenChange: (open: boolean) => void;

	/** The person settles a session or brings it back. */
	onSettling: (identifier: string, settling: Settling) => void;

	/** Whether a new session can start now. */
	canStartSession: boolean;

	/** The button for a new session was pressed. */
	onNewSession: () => void;

	onOpenSettings: () => void;
};

/**
 * The screen of the sessions. The layout that shows it draws the title above it. Whatever opens a session, its row comes
 * in sight: the list scrolls to it, and clears a search that hides it.
 */
export function SessionList(properties: SessionListProperties) {
	const classes = () => sessionListClasses();
	/**
	 * The group that each session was in when the person settled it or brought it back here. Its row stays there while the
	 * pointer is in the list, so that the same press takes a wrong one back and no other row comes under it.
	 */
	const movedFrom = signal<ReadonlyMap<string, SessionState>>(new Map());

	const groups = computed(() => groupSessions(properties.sessions, movedFrom()));
	const isSearching = computed(() => properties.search.trim() !== "");

	// They stay the same while the person writes the text.
	const newSettings = computed(() => properties.newSession?.settings);
	const unstarted = (): UnstartedSession | undefined => {
		const settings = newSettings();

		if (!settings) return undefined;

		const session = { ...settings, title: t("newSession.title") };

		return holdsWords(sessionText(session), properties.search) ? session : undefined;
	};

	const hasPointer = signal(false);

	const forgetMoves = () => {
		if (untracked(movedFrom).size > 0) movedFrom.set(new Map());
	};

	effect(() => {
		if (!hasPointer()) forgetMoves();
	});

	const changeSettling = (session: Session, group: SessionState, settling: Settling) => {
		batch(() => {
			movedFrom.update((moves) => new Map(moves).set(session.identifier, group));
			properties.onSettling(session.identifier, settling);
		});

		announce(t(`sessionRow.${settling === "settle" ? "settled" : "active"}`));
	};

	const rows = new Map<string, ViewRef>();
	let newSessionRow: ViewRef | undefined;

	const keepRow = (identifier: string, row: ViewRef) => {
		rows.set(identifier, row);

		// A session that changes its group can have its next row before the last one goes.
		cleanup(() => {
			if (rows.get(identifier) === row) rows.delete(identifier);
		});
	};

	const openRow = () => (properties.newSessionOpen ? newSessionRow : rows.get(properties.selected ?? ""));
	const openSession = () => properties.sessions.find((session) => session.identifier === properties.selected);
	const findsOpen = () => (properties.newSessionOpen ? unstarted() : openSession()) !== undefined;

	// Only an opening brings a row in sight. A key in the search or a session that changes its group leaves the list as the
	// person has it.
	effect(() => {
		const isOpen = properties.newSessionOpen ? newSettings() !== undefined : properties.selected !== undefined;

		if (!isOpen) return;

		if (!untracked(findsOpen)) properties.onSearch("");

		if (!untracked(hasPointer)) forgetMoves();

		// A row that the search or the folded group hid is there at the end of the turn.
		queueMicrotask(() => openRow()?.reveal({ vertical: "nearest", animated: false }));
	});

	const foldSettled = (open: boolean, [first]: Session[]) => {
		fadeWithLessMotion();
		properties.onSettledOpenChange(open);

		if (!open) return;

		// The heading can be the last thing in sight, and its rows come under it.
		queueMicrotask(() => {
			rows.get(first.identifier)?.reveal({ vertical: "nearest", animated: !reduceMotion() });
		});
	};

	const rowsOf = (group: Accessor<SessionGroup>) => (
		<Each of={group().sessions} key={(session) => session.identifier}>
			{(session) => {
				const left = () => session().state !== group().state;

				return (
					<SessionRow
						ref={(row) => keepRow(session().identifier, row)}
						session={session()}
						left={left()}
						selected={session().identifier === properties.selected && !left()}
						hasDraft={properties.hasDraft(session().identifier)}
						onPress={() => properties.onSelect(session().identifier)}
						onSettling={(settling) => changeSettling(session(), group().state, settling)}
					/>
				);
			}}
		</Each>
	);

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
					keys={commandKeys("session.new")}
					disabled={!properties.canStartSession}
					onPress={properties.onNewSession}
				/>
			</View>
			<Scroll
				fadingEdgeLength={12}
				class={classes().sessions()}
				contentClass={classes().sessionsContent()}
				onMouseEnter={() => hasPointer.set(true)}
				onMouseLeave={() => hasPointer.set(false)}
			>
				<If when={unstarted()}>
					{(session) => (
						// With the space above it, so that the list scrolls to its top and the row is clear of the fade.
						<View ref={(row) => (newSessionRow = row)} class={classes().newSession()}>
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
						<If
							when={group().state === "settled"}
							else={
								<View class={classes().group()}>
									<Text role="header" accessibilityLevel={2} class={classes().groupLabel()}>
										{t(`sessionList.groups.${group().state}`)}
									</Text>
									{rowsOf(group)}
								</View>
							}
						>
							<FoldingGroup
								label={t("sessionList.groups.settled")}
								count={group().count}
								open={properties.settledOpen}
								fixed={isSearching()}
								holdsOpen={openSession()?.state === "settled"}
								onOpenChange={(open) => foldSettled(open, group().sessions)}
							>
								{rowsOf(group)}
							</FoldingGroup>
						</If>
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
					keys={commandKeys("settings.open")}
					tooltipPlacement="top"
					tooltipAlign="start"
					onPress={properties.onOpenSettings}
				/>
			</View>
		</View>
	);
}
