import type { Folds } from "../../../navigation/folds";
import type { DraftRow as Draft } from "../../../sessions/draft-rows";
import type { SessionGroup } from "../../../sessions/groups";
import type { Session, SessionState, Settling } from "../../../sessions/session";
import type { Accessor, InputRef, JSX, ScrollRef } from "nsh";

import { IconButton } from "@jade/components/icon-button";
import { SearchField } from "@jade/components/search-field";
import { messageSquareIcon, plusIcon, searchIcon, settingsIcon, xIcon } from "@jade/icons";
import { announce, batch, computed, effect, platform, reduceMotion, Scroll, signal, Text, untracked, View } from "nsh";
import { t } from "nsh/i18n";

import { commandKeys } from "../../../commands/registry";
import { holdsWords } from "../../../search";
import { readFamilies, rowsUnder, standingOf, wayUp } from "../../../sessions/family";
import { groupSessions } from "../../../sessions/groups";
import { sessionText } from "../../../sessions/state";
import { DraftRow } from "../../molecules/draft-row";
import { EmptyState } from "../../molecules/empty-state";
import { FoldingGroup } from "../../molecules/folding-group";
import { ROW_BUTTON } from "../../molecules/listed-session";
import { SessionRow } from "../../molecules/session-row";
import { StartedRows, startedStop } from "../../molecules/started-rows";
import { fadeWithLessMotion } from "../../motion";
import { createPressHold } from "../../press-hold";
import { createSoftEdges } from "../../soft-edges";
import { createStops } from "../../stops";
import { sessionListClasses } from "./classes";

const DRAFTS = "drafts";
const SETTLED_HEADING = "settled";

/** The groups that a session can have a row in. */
const HEADS: readonly SessionState[] = ["waiting", "active", "working", "settled"];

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
	/**
	 * The layout has bars of the system over the list, with the search, the settings and the button for a new session. The
	 * list then scrolls under them and has none of these itself.
	 */
	hasBars?: boolean;

	/** What stands over the sessions, or in their place. */
	notice?: JSX.Element;

	/** Whether the notice says that the host is away. */
	isHostAway?: boolean;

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

	/** Gives the field of the search, to move the keyboard to it. */
	searchRef?: (input: InputRef) => void;

	onSearch: (text: string) => void;
	onSelect: (identifier: string) => void;

	/** Whether the group of the settled sessions is open. While it is folded, its heading alone shows. */
	settledOpen: boolean;
	onSettledOpenChange: (open: boolean) => void;

	/** Which sessions show those under them. */
	folds: Folds;

	/** Ends the turn of a session that stands under another one. */
	onStop: (identifier: string) => void;

	/** The person settles a session or brings it back. */
	onSettling: (identifier: string, settling: Settling) => void;

	/** Deletes a session after a question. */
	onDelete: (identifier: string) => void;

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
	const classes = () => sessionListClasses({ hasBars: properties.hasBars });

	/**
	 * The group that each session was in when the person settled it or brought it back here. Its row stays there while the
	 * pointer or the keyboard is in the list, so that the same press takes a wrong one back and no other row comes under it.
	 */
	const movedFrom = signal<ReadonlyMap<string, SessionState>>(new Map());

	/**
	 * The sessions that the person stopped here. Their rows stay as long as those, so that the next one does not come under
	 * a pointer that has just stopped something.
	 */
	const stoppedHere = signal<ReadonlySet<string>>(new Set());

	const isSearching = computed(() => properties.search.trim() !== "");

	const currentFamilies = computed(() => readFamilies(properties.sessions));
	const currentGroups = computed(() => groupSessions(properties.sessions, movedFrom(), currentFamilies()));
	const currentDrafts = computed(() =>
		// A key in one of many drafts comes here too, and a search reads all of them.
		isSearching()
			? properties.drafts.filter((draft) => holdsWords(sessionText(draft), properties.search))
			: [...properties.drafts],
	);

	const press = createPressHold(
		computed(() => ({ groups: currentGroups(), drafts: currentDrafts(), families: currentFamilies() })),
	);
	const groups = computed(() => press.shown().groups);
	const drafts = computed(() => press.shown().drafts);
	const families = computed(() => press.shown().families);
	const familyOf = (session: string) => families().under.get(session);

	// A search shows all that it found.
	const isUnfolded = (session: string) => isSearching() || properties.folds.isOpen(session);

	/** The open session and what it is under, whose rows the person needs to see where they are. */
	const wayToOpen = computed(() => {
		const { selected } = properties;

		return new Set(selected === undefined ? [] : [selected, ...wayUp(families(), selected)]);
	});

	const keepsRow = (session: string) => isSearching() || stoppedHere().has(session) || wayToOpen().has(session);

	/** The sessions that have a row under another one, also while it is folded. */
	const startedUnder = (session: string) => {
		const family = familyOf(session);

		return family ? rowsUnder(family, keepsRow) : [];
	};

	/** What the arrows reach under the row of a session. */
	const stopsUnder = (session: string) =>
		isUnfolded(session) ? startedUnder(session).map(({ identifier }) => startedStop(identifier)) : [];

	const openSession = computed(() => properties.sessions.find((session) => session.identifier === properties.selected));

	const order = computed(() => [
		...drafts().map(({ identifier }) => rowOf(DRAFTS, identifier)),
		...groups().flatMap(({ state, sessions }) => {
			const rows = sessions.flatMap(({ identifier }) => [rowOf(state, identifier), ...stopsUnder(identifier)]);

			if (state !== "settled" || isSearching()) return rows;

			return [SETTLED_HEADING, ...(properties.settledOpen ? rows : [])];
		}),
	]);

	const findSession = (identifier: string | undefined) =>
		properties.sessions.find((session) => session.identifier === identifier);

	/** The row that a session has by itself, or under another one, or that of the nearest one that it is under. */
	const stopOf = (session: string): string | undefined => {
		for (const identifier of [session, ...wayUp(families(), session)]) {
			if (order().includes(startedStop(identifier))) return startedStop(identifier);

			const held = findSession(identifier);
			const row = held && rowOf(standingOf(held, familyOf(identifier)), identifier);

			if (row !== undefined && order().includes(row)) return row;
		}

		return undefined;
	};

	/** The row of what is open, or the heading of the group that hides it. */
	const openStop = () => {
		if (properties.openDraft !== undefined) return rowOf(DRAFTS, properties.openDraft);

		const session = openSession();

		return session && (stopOf(session.identifier) ?? SETTLED_HEADING);
	};

	/** The session whose row stands for the open one, which has none of its own in sight. */
	const holdsOpen = computed(() => {
		const stop = openStop();

		if (stop === undefined || stop === SETTLED_HEADING || properties.openDraft !== undefined) return undefined;

		const shown = stop.slice(stop.indexOf("/") + 1);

		return shown === properties.selected ? undefined : shown;
	});

	let list: ScrollRef | undefined;
	const edges = createSoftEdges();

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
		buttons: [ROW_BUTTON],
		start: openStop,
		opened: () => [properties.openDraft, properties.selected],
		onReach: showAround,
		follow: (row) => stopOf(row.slice(row.indexOf("/") + 1)),
		takesSide: (stop, direction) => {
			const session = foldedAt(stop);

			// The right arrow shows what is under a row first, and goes to its button with the next press.
			if (session === undefined || isUnfolded(session) === (direction === "right")) return false;

			fold(session, direction === "right");

			return true;
		},
		onSide: (stop, direction) => {
			if (stop === SETTLED_HEADING) return foldSettled(direction === "left");

			const place = under(stop);

			// As in a tree, the left arrow goes from a row to the one that it is under.
			if (place !== undefined && direction === "left") stops.focus(headOf(place));
		},
	});

	/** The session at a stop, when the person can fold what is under it. */
	const foldedAt = (stop: string) => {
		const session = stop.slice(stop.indexOf("/") + 1);

		return !isSearching() && stop === headOf(session) && startedUnder(session).length > 0 ? session : undefined;
	};

	/** The stop of the row of a session that others have their rows under. */
	const headOf = (session: string) => order().find((stop) => HEADS.some((group) => stop === rowOf(group, session)));

	/** The session that a stop has its row under. */
	const under = (stop: string) =>
		groups()
			.flatMap(({ sessions }) => sessions)
			.find(({ identifier }) => stopsUnder(identifier).includes(stop))?.identifier;

	const fold = (session: string, isOpen: boolean) => {
		fadeWithLessMotion();
		properties.folds.setOpen(session, isOpen);
	};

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
	 * The person did something from the menu of a row, which took the pointer and the keyboard. The row stays until one of
	 * them was in the list again.
	 */
	const comesFromMenu = signal(false);

	const isInUse = computed(() => hasPointer() || stops.hasKeyboard() || comesFromMenu());

	/** Lets the rows go that stayed for the pointer and the keyboard, once neither is in the list. */
	const forgetMoves = () => {
		if (isInUse()) return;

		if (movedFrom().size > 0) movedFrom.set(new Map());

		if (stoppedHere().size > 0) stoppedHere.set(new Set());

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

	const stop = (identifier: string) => {
		if (isInUse()) stoppedHere.update((sessions) => new Set([...sessions, identifier]));

		properties.onStop(identifier);
	};

	/** The row that a finger moved away from the button behind it. */
	const swiped = signal<string>();

	const changeSettling = (pressed: Session, group: SessionState | undefined, settling: Settling) => {
		// Its turn can have ended since the press went down.
		const session = properties.sessions.find(({ identifier }) => identifier === pressed.identifier) ?? pressed;

		press.release();

		batch(() => {
			// Nothing rests on the list of a phone, so there the row goes at once. One under another session goes with it.
			if (platform.desktop && group !== undefined) {
				if (!isInUse()) comesFromMenu.set(true);

				movedFrom.update((moves) => new Map(moves).set(session.identifier, group));
			}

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

	const isAnySwiped = computed(() => swiped() !== undefined);

	const rowsOf = (group: Accessor<SessionGroup>) => (
		<Each of={group().sessions} key={(session) => session.identifier}>
			{(session) => {
				// The key of its group, which stays while the sessions in the group change.
				const { state } = untracked(group);
				const { identifier } = untracked(session);
				const family = computed(() => familyOf(identifier));
				const left = computed(() => standingOf(session(), family()) !== state);
				const under = computed(() => (left() ? [] : startedUnder(identifier)));
				const showsUnder = computed(() => under().length > 0 && isUnfolded(identifier));

				return (
					<>
						<SessionRow
							stop={rowOf(state, identifier)}
							stops={stops}
							session={session()}
							family={family()}
							isUnfolded={showsUnder()}
							onFoldChange={under().length > 0 && !isSearching() ? (isOpen) => fold(identifier, isOpen) : undefined}
							holdsOpen={holdsOpen() === identifier && !left()}
							left={left()}
							selected={identifier === properties.selected && !left()}
							hasDraft={properties.hasDraft(identifier)}
							onPress={() => select(properties.onSelect, identifier)}
							onSettling={(settling) => changeSettling(session(), state, settling)}
							onDelete={() => properties.onDelete(identifier)}
							isSwiped={swiped() === identifier}
							isAnySwiped={isAnySwiped()}
							onSwipedChange={(isSwiped) => swiped.set(isSwiped ? identifier : undefined)}
						/>
						{/* It is there without a row too, so that the last one can close. */}
						<If when={family() !== undefined && !left() && isUnfolded(identifier)}>
							<StartedRows
								parent={session()}
								rows={under()}
								families={families()}
								titleOf={(other) => findSession(other)?.title}
								hasDraft={properties.hasDraft}
								selected={properties.selected}
								holdsOpen={holdsOpen()}
								stops={stops}
								onSelect={(started) => select(properties.onSelect, started)}
								onStop={stop}
								onSettling={(started, settling) => changeSettling(started, undefined, settling)}
								onDelete={properties.onDelete}
							/>
						</If>
					</>
				);
			}}
		</Each>
	);

	/** A list with bars of the system has all of the screen. */
	const place = properties.hasBars ? "page" : "list";

	const isEmpty = () => properties.loaded && groups().length === 0 && drafts().length === 0;

	const drawEmpty = () => (
		<If
			when={properties.search.trim() === ""}
			else={
				<EmptyState
					place={place}
					glyph={searchIcon}
					title={t("emptyState.search.title", { search: properties.search.trim() })}
					text={t("emptyState.search.text")}
					actions={[
						{
							name: "clearSearch",
							label: t("emptyState.clear"),
							symbol: "xmark",
							glyph: xIcon,
							run: () => properties.onSearch(""),
						},
					]}
				/>
			}
		>
			{/* What the host does says already why there are none. */}
			<If when={!properties.isHostAway}>
				<EmptyState
					place={place}
					glyph={messageSquareIcon}
					title={t("emptyState.sessions.title")}
					text={t("emptyState.sessions.text")}
					actions={
						// The screen of a new session is open beside the list already.
						properties.canStartSession && properties.openDraft === undefined
							? [
									{
										name: "startSession",
										label: t("sessionList.newSession"),
										symbol: "plus",
										glyph: plusIcon,
										run: properties.onNewSession,
									},
								]
							: []
					}
				/>
			</If>
		</If>
	);

	return (
		<View class={classes().base()}>
			<If when={!properties.hasBars}>
				<View class={classes().tools()}>
					<SearchField
						ref={properties.searchRef}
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
			</If>
			<Scroll
				ref={(element) => {
					list = element;
					edges.keep(element);
				}}
				// Under bars of the system the content fades by itself.
				fadingEdgeLength={properties.hasBars ? 0 : 12}
				keyboardDismissMode={properties.hasBars ? "interactive" : "none"}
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
				onScroll={() => swiped.set(undefined)}
				onTouchStart={press.hold}
				onTouchEnd={press.end}
				onTouchCancel={press.release}
			>
				{properties.notice}
				<If when={drafts().length > 0}>
					<View class={classes().group()}>
						<Text role="header" accessibilityLevel={2} class={classes().groupLabel()}>
							{t("sessionList.groups.drafts")}
						</Text>
						<Each of={drafts()} key={(draft) => draft.identifier}>
							{(draft) => {
								const { identifier } = draft();

								return (
									<DraftRow
										stop={rowOf(DRAFTS, identifier)}
										stops={stops}
										draft={draft()}
										selected={identifier === properties.openDraft}
										isStarting={properties.isStarting(identifier)}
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
				<View accessibilityLiveRegion="polite" class={isEmpty() ? classes().empty() : undefined}>
					<If when={isEmpty()}>{drawEmpty()}</If>
				</View>
				<If when={properties.hasBars}>
					<View class={classes().end()} />
				</If>
			</Scroll>
			<If when={properties.hasBars}>
				<View ios={edges.over("top")} class={classes().header()} style={{ pointerEvents: "none" }} />
			</If>
			<If when={!properties.hasBars}>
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
			</If>
		</View>
	);
}
