import type { DraftRow as Draft } from "../../../sessions/draft-rows";
import type { SessionGroup } from "../../../sessions/groups";
import type { Session, SessionState, Settling } from "../../../sessions/session";
import type { Accessor, ScrollRef } from "nsh";

import { IconButton } from "@jade/components/icon-button";
import { SearchField } from "@jade/components/search-field";
import { plusIcon, settingsIcon } from "@jade/icons";
import { announce, batch, computed, effect, reduceMotion, Scroll, signal, Text, untracked, View } from "nsh";
import { t } from "nsh/i18n";

import { commandKeys } from "../../../commands/registry";
import { holdsWords } from "../../../search";
import { groupSessions } from "../../../sessions/groups";
import { sessionText } from "../../../sessions/state";
import { DraftRow } from "../../molecules/draft-row";
import { FoldingGroup } from "../../molecules/folding-group";
import { SessionRow } from "../../molecules/session-row";
import { fadeWithLessMotion } from "../../motion";
import { createPressHold } from "../../press-hold";
import { createStops } from "../../stops";
import { sessionListClasses } from "./classes";

const DRAFTS = "drafts";
const SETTLED_HEADING = "settled";

/** The name of a row for the keyboard. A session that left a group can have a row there and in its new one. */
function rowOf(group: SessionState | typeof DRAFTS, session: string): string {
	return `${group}/${session}`;
}

/** What a session is after the person settled it or took that back. One with a turn stays where it is until that ends. */
function stateAfter({ state }: Session, settling: Settling) {
	if (state === "working" || state === "waiting") return settling === "settle" ? "settlesAfterTurn" : "staysAfterTurn";

	return settling === "settle" ? "settled" : "active";
}

type SessionListProperties = {
	sessions: Session[];

	/** Whether the sessions are there. Before that, the list does not say that there are none. */
	loaded: boolean;

	/** The identifier of the open session, if one is open. */
	selected?: string;

	/** Whether the person wrote a text for a session and did not send it. */
	hasDraft: (identifier: string) => boolean;

	/** The sessions that wait for their first message, in a group above the others. */
	drafts: readonly Draft[];

	/** The identifier of the one that is open in front of the others, if one is. */
	openDraft?: string;

	/** Whether that one starts now. */
	isStarting: (draft: string) => boolean;

	onSelectDraft: (identifier: string) => void;

	/** The row of a draft that the person deleted stays until `onForgetDeleted`, and takes that back meanwhile. */
	onDeleteDraft: (identifier: string) => void;
	onRestoreDraft: (identifier: string) => void;
	onForgetDeleted: () => void;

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
 * in sight: the list scrolls to it, and clears a search that hides it. The keyboard has one stop of Tab in it, and goes
 * from row to row with the arrows.
 */
export function SessionList(properties: SessionListProperties) {
	const classes = () => sessionListClasses();

	/**
	 * The group that each session was in when the person settled it or brought it back here. Its row stays there while the
	 * pointer or the keyboard is in the list, so that the same press takes a wrong one back and no other row comes under it.
	 */
	const movedFrom = signal<ReadonlyMap<string, SessionState>>(new Map());

	const isSearching = computed(() => properties.search.trim() !== "");

	const currentGroups = computed(() => groupSessions(properties.sessions, movedFrom()));
	const currentDrafts = computed(() =>
		// A key in one of many drafts comes here too, and a search reads all of them.
		isSearching()
			? properties.drafts.filter((draft) => holdsWords(sessionText(draft), properties.search))
			: [...properties.drafts],
	);

	const press = createPressHold(computed(() => ({ groups: currentGroups(), drafts: currentDrafts() })));
	const groups = computed(() => press.shown().groups);
	const drafts = computed(() => press.shown().drafts);

	const openSession = computed(() => properties.sessions.find((session) => session.identifier === properties.selected));

	const order = computed(() => [
		...drafts().map(({ identifier }) => rowOf(DRAFTS, identifier)),
		...groups().flatMap(({ state, sessions }) => {
			const rows = sessions.map((session) => rowOf(state, session.identifier));

			if (state !== "settled" || isSearching()) return rows;

			return [SETTLED_HEADING, ...(properties.settledOpen ? rows : [])];
		}),
	]);

	/** The row of what is open, or the heading of the group that hides it. */
	const openStop = () => {
		if (properties.openDraft !== undefined) return rowOf(DRAFTS, properties.openDraft);

		const session = openSession();

		if (!session) return undefined;

		const row = rowOf(session.state, session.identifier);

		return order().includes(row) ? row : SETTLED_HEADING;
	};

	let list: ScrollRef | undefined;

	const show = (stop: string, animated = false) => {
		stops.element(stop)?.reveal({ vertical: "nearest", animated });
	};

	const showTop = () => list?.scrollTo({ y: 0, animated: false });

	/** Brings the stop that the keyboard reached in sight with those beside it, so that its ring is clear of the fade. */
	const showAround = (stop: string) => {
		const index = order().indexOf(stop);

		if (index === 0) return showTop();

		if (index === order().length - 1) return list?.scrollToEnd({ animated: false });

		for (const near of [order()[index + 1], order()[index - 1], stop]) show(near);
	};

	const stops = createStops({
		order,
		buttons: ["button"],
		start: openStop,
		opened: () => [properties.openDraft, properties.selected],
		onReach: showAround,
		follow: (row) => {
			const lost = row.slice(row.indexOf("/") + 1);
			const session = properties.sessions.find(({ identifier }) => identifier === lost);

			return session && rowOf(session.state, session.identifier);
		},
		onSide: (stop, direction) => {
			if (stop === SETTLED_HEADING) foldSettled(direction === "left");
		},
	});

	const foldSettled = (folded: boolean) => {
		if (folded !== properties.settledOpen) return;

		fadeWithLessMotion();
		properties.onSettledOpenChange(!folded);

		if (folded) return;

		// The heading can be the last thing in sight, and its rows come under it.
		queueMicrotask(() => show(order()[order().indexOf(SETTLED_HEADING) + 1], !reduceMotion()));
	};

	const hasPointer = signal(false);

	/**
	 * The person deleted a draft from its menu, which took the pointer and the keyboard. The row stays until one of them was
	 * in the list again.
	 */
	const comesFromMenu = signal(false);

	const isInUse = computed(() => hasPointer() || stops.hasKeyboard() || comesFromMenu());

	/** Lets the rows go that stayed for the pointer and the keyboard, once neither is in the list. */
	const forgetMoves = () => {
		if (isInUse()) return;

		if (movedFrom().size > 0) movedFrom.set(new Map());

		properties.onForgetDeleted();
	};

	/** Opens something from its row. A finger is never in the list, so what it moved goes with the next opening. */
	const select = (open: (identifier: string) => void, identifier: string) => {
		// What opens comes in sight, in the place that it has now.
		press.release();
		forgetMoves();

		// It can be gone since the press went down.
		if ([...properties.sessions, ...properties.drafts].some((each) => each.identifier === identifier)) open(identifier);
	};

	const deleteDraft = (identifier: string) => {
		batch(() => {
			if (!isInUse()) comesFromMenu.set(true);

			properties.onDeleteDraft(identifier);
		});

		announce(t("draftRow.deleted"));
	};

	const changeSettling = (pressed: Session, group: SessionState, settling: Settling) => {
		// Its turn can have ended since the press went down.
		const session = properties.sessions.find(({ identifier }) => identifier === pressed.identifier) ?? pressed;

		press.release();

		batch(() => {
			movedFrom.update((moves) => new Map(moves).set(session.identifier, group));
			properties.onSettling(session.identifier, settling);
		});

		announce(t(`sessionRow.${stateAfter(session, settling)}`));
	};

	// Only an opening brings a row in sight. A key in the search or a session that changes its group leaves the list as the
	// person has it.
	effect(() => {
		if (properties.openDraft === undefined && properties.selected === undefined) return;

		// A row that the search or the folded group hid is there at the end of the turn.
		queueMicrotask(() => {
			const stop = openStop();

			// The first row has its heading above it.
			if (stop === order()[0]) return showTop();

			if (stop !== undefined) show(stop);
		});
	});

	const rowsOf = (group: Accessor<SessionGroup>) => (
		<Each of={group().sessions} key={(session) => session.identifier}>
			{(session) => {
				// The key of its group, which stays while the sessions in the group change.
				const { state } = untracked(group);
				const row = rowOf(state, session().identifier);
				const left = () => session().state !== state;

				// Its own value, so that a move of the keyboard draws again only the rows that it leaves and reaches.
				const isStop = computed(() => stops.isCurrent(row));

				return (
					<SessionRow
						ref={(element) => stops.keep(row, element)}
						buttonRef={(element) => stops.keep(row, element, "button")}
						session={session()}
						left={left()}
						selected={session().identifier === properties.selected && !left()}
						hasDraft={properties.hasDraft(session().identifier)}
						focusable={isStop()}
						buttonFocusable={stops.isCurrent(row, "button")}
						onPress={() => select(properties.onSelect, session().identifier)}
						onSettling={(settling) => changeSettling(session(), state, settling)}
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
					onChange={(text) => {
						stops.reset();
						properties.onSearch(text);
					}}
					onDown={() => stops.focus()}
				/>
				<IconButton
					icon={plusIcon}
					label={t("sessionList.newSession")}
					keys={commandKeys("session.new")}
					disabled={!properties.canStartSession}
					// Tab goes from the search to what it found. The keyboard starts a session with the keys of the command.
					focusable={false}
					onPress={properties.onNewSession}
				/>
			</View>
			<Scroll
				ref={(element) => (list = element)}
				fadingEdgeLength={12}
				class={classes().sessions()}
				contentClass={classes().sessionsContent()}
				onFocusIn={() => {
					stops.enter();
					comesFromMenu.set(false);
				}}
				onFocusOut={() => {
					stops.leave();
					forgetMoves();
				}}
				onMouseEnter={() => {
					hasPointer.set(true);
					comesFromMenu.set(false);
				}}
				onMouseLeave={() => {
					hasPointer.set(false);
					forgetMoves();
				}}
				onTouchStart={press.hold}
				onTouchEnd={press.end}
				onTouchCancel={press.release}
			>
				<If when={drafts().length > 0}>
					<View class={classes().group()}>
						<Text role="header" accessibilityLevel={2} class={classes().groupLabel()}>
							{t("sessionList.groups.drafts")}
						</Text>
						<Each of={drafts()} key={(draft) => draft.identifier}>
							{(draft) => {
								const { identifier } = draft();
								const row = rowOf(DRAFTS, identifier);
								const isStop = computed(() => stops.isCurrent(row));

								return (
									<DraftRow
										ref={(element) => stops.keep(row, element)}
										buttonRef={(element) => stops.keep(row, element, "button")}
										draft={draft()}
										selected={identifier === properties.openDraft}
										isStarting={properties.isStarting(identifier)}
										focusable={isStop()}
										buttonFocusable={stops.isCurrent(row, "button")}
										onPress={() => select(properties.onSelectDraft, identifier)}
										onDelete={() => deleteDraft(identifier)}
										onRestore={() => {
											properties.onRestoreDraft(identifier);
											announce(t("draftRow.restored"));
										}}
									/>
								);
							}}
						</Each>
					</View>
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
								ref={(element) => stops.keep(SETTLED_HEADING, element)}
								label={t("sessionList.groups.settled")}
								count={group().count}
								open={properties.settledOpen}
								fixed={isSearching()}
								holdsOpen={openSession()?.state === "settled"}
								focusable={stops.isCurrent(SETTLED_HEADING)}
								onOpenChange={(open) => foldSettled(!open)}
							>
								{rowsOf(group)}
							</FoldingGroup>
						</If>
					)}
				</Each>
				{/* A screen reader announces what changes in a region that was there before. */}
				<View accessibilityLiveRegion="polite">
					<If when={properties.loaded && groups().length === 0 && drafts().length === 0}>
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
