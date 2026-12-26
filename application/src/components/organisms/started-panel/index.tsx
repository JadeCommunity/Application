import type { Session } from "../../../sessions/session";
import type { SessionViewProperties } from "../../../views/registry";
import type { Accessor, ScrollRef } from "nsh";

import { Button } from "@jade/components/button";
import { layersIcon } from "@jade/icons";
import { computed, effect, platform, Scroll, signal, Text, untracked, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { t } from "nsh/i18n";

import { originsOf } from "../../../sessions/family";
import { formatCount } from "../../../sessions/format";
import { groupStarted } from "../../../sessions/started";
import { OpeningArrow } from "../../atoms/opening-arrow";
import { EmptyPage } from "../../molecules/empty-state";
import { emptyVariant } from "../../molecules/empty-state/variant";
import { ROW_BUTTON } from "../../molecules/listed-session";
import { OtherSessionsContext } from "../../other-sessions";
import { createSoftEdges, HAS_SOFT_EDGES } from "../../soft-edges";
import { costLines } from "../../started-costs";
import { StartedToolsContext } from "../../started-tools";
import { createStops } from "../../stops";
import { Asking } from "./asking";
import { startedItemClasses, startedPanelClasses } from "./classes";
import { Costs } from "./costs";
import { StartedItem } from "./item";

/** What the arrows reach the line over the finished ones by. */
const FINISHED = "finished";

const GROUPS = ["waiting", "working", "stopped"] as const;

/** What a request takes of the panel by itself, in points. It leaves a line of the list, which says that more follow. */
const REQUEST_HEIGHT = 480;
const LIST_HEIGHT = 44;

/**
 * All of the panel is one page that scrolls on a phone, with the request in it and the costs at its end. There the person
 * reaches the answers past what they allow, and on a desktop the request stays over the list, so neither shows an answer
 * alone.
 */
const SCROLLS_WHOLE = !platform.desktop;

/** The heading over a request and the line of the session that asks, with the space around both, in points. */
const OVER_REQUEST = 100;

/**
 * The sessions that the open one started, beside its conversation: what each one does, for how long and at what cost. The
 * person answers from here, and a press on one opens it in the middle of the window, with its own sessions here (T-0204).
 */
export function StartedPanel(properties: SessionViewProperties) {
	const { identifier: parent } = properties.session;
	const tools = StartedToolsContext();
	const others = OtherSessionsContext();
	let list: ScrollRef | undefined;
	const height = signal(0);
	const costHeight = signal(0);
	const edges = createSoftEdges();

	const family = computed(() => tools.families().under.get(parent));

	/** The sessions that the open one comes from. The header of a desktop has them, and that of a phone has no room. */
	const origins = computed(() => (platform.desktop ? [] : originsOf(properties.session, others.find)));
	const started = computed(() => tools.started(parent));
	const workOf = (session: string) => started().work.get(session);

	const groups = computed(() => {
		const held = family();

		return held && groupStarted(held, started());
	});

	/** The session whose request is open. The others name theirs in a line, with a button that opens it. */
	const picked = signal<string>();
	const canAnswer = ({ identifier }: Session) => (workOf(identifier)?.waiting.length ?? 0) > 0;
	const asking = computed(() => {
		const waiting = groups()?.waiting.filter(canAnswer) ?? [];

		return waiting.find(({ identifier }) => identifier === picked()) ?? waiting.at(0);
	});

	/** Opens the request of a session over the list, which then shows what follows it. */
	const answer = (session: string) => {
		picked.set(session);
		list?.scrollTo({ y: 0, animated: false });
	};

	const listed = (group: (typeof GROUPS)[number]) =>
		groups()?.[group].filter(({ identifier }) => identifier !== asking()?.identifier) ?? [];

	const finished = () => groups()?.finished ?? [];

	/** The finished ones are behind a line, unless there is nothing else to look at. */
	const showsFinished = computed(
		() =>
			tools.folds.showsFinished(parent) ??
			(asking() === undefined && GROUPS.every((name) => listed(name).length === 0)),
	);
	const isFollowed = () => asking() !== undefined && listed("waiting").length > 0;
	const classes = () => startedPanelClasses({ isFollowed: isFollowed(), touch: !platform.desktop });

	const costs = computed(() => costLines({ count: tools.count(parent), total: started().total }, tools.costOf(parent)));

	const room = () => Math.max(0, height() - (SCROLLS_WHOLE ? 0 : costHeight()) - OVER_REQUEST);

	const stops = createStops({
		order: () => {
			const shown = [...origins(), asking(), ...GROUPS.flatMap(listed)].flatMap((session) => session?.identifier ?? []);
			const rest = showsFinished() ? finished().map(({ identifier }) => identifier) : [];

			return [...shown, ...(finished().length > 0 ? [FINISHED] : []), ...rest];
		},
		buttons: [ROW_BUTTON],
		start: () => undefined,
		follow: () => undefined,
		onReach: (stop) => stops.element(stop)?.reveal({ vertical: "nearest", animated: false }),
		onSide: (stop, direction) => {
			if (stop === FINISHED) tools.folds.setShowsFinished(parent, direction === "right");
		},
	});

	/** The keyboard is on a request, which goes with its answer. */
	let isAnswering = false;

	effect(() => {
		const next = asking()?.identifier;

		// The next request, or the first of the sessions, takes the keyboard. It would be nowhere otherwise.
		if (isAnswering) untracked(() => stops.focus(next));

		isAnswering = false;
	});

	const startedBy = (session: string) => {
		const by = tools.families().parents.get(session);

		return by === undefined || by === parent ? undefined : others.find(by)?.title;
	};

	const drawItem = (session: Accessor<Session>) => {
		const { identifier } = session();

		return (
			<StartedItem session={session()} work={workOf(identifier)} startedBy={startedBy(identifier)} stops={stops}>
				<If when={canAnswer(session())}>
					<Button
						label={t("started.answer")}
						class={startedItemClasses().answer()}
						onPress={() => answer(identifier)}
					/>
				</If>
			</StartedItem>
		);
	};

	const heading = (name: (typeof GROUPS)[number] | "origins") => (
		<Text role="header" accessibilityLevel={2} class={classes().heading()}>
			{t(`started.groups.${name}`)}
		</Text>
	);

	const drawOrigins = () => (
		<If when={origins().length > 0}>
			<View class={classes().asking()}>
				{heading("origins")}
				<View class={classes().items()}>
					<Each of={origins()} key={({ identifier }) => identifier}>
						{(session) => <StartedItem session={session()} stops={stops} />}
					</Each>
				</View>
			</View>
		</If>
	);

	const drawAsking = () => (
		<Each of={[asking()].filter((session) => session !== undefined)} key={({ identifier }) => identifier}>
			{(session) => (
				<View
					class={classes().asking()}
					onFocusIn={() => (isAnswering = true)}
					onFocusOut={() => {
						// It also goes out as the request goes, which the effect hears of first.
						queueMicrotask(() => (isAnswering = false));
					}}
				>
					{heading("waiting")}
					<StartedItem
						session={session()}
						work={workOf(session().identifier)}
						isAsking
						isAlone={!isFollowed()}
						stops={stops}
					>
						<Asking
							requests={tools.requestsOf(session().identifier)}
							room={room()}
							wanted={Math.min(REQUEST_HEIGHT, room() - LIST_HEIGHT)}
							isWhole={SCROLLS_WHOLE}
						/>
					</StartedItem>
				</View>
			)}
		</Each>
	);

	const drawList = () => (
		<>
			<Each of={GROUPS.filter((name) => listed(name).length > 0)} key={(name) => name}>
				{(name) => (
					<View>
						<If when={name() !== "waiting" || !isFollowed()}>{heading(name())}</If>
						<View class={classes().items()}>
							<Each of={listed(name())} key={({ identifier }) => identifier}>
								{drawItem}
							</Each>
						</View>
					</View>
				)}
			</Each>
			<If when={finished().length > 0}>
				<View>
					<BaseButton
						ref={(element) => stops.keep(FINISHED, element)}
						testID="finishedStarted"
						focusable={stops.isCurrent(FINISHED)}
						expanded={showsFinished()}
						class={classes().finished()}
						onFocusIn={stops.enter}
						onFocusOut={() => void stops.leave()}
						onPress={() => tools.folds.setShowsFinished(parent, !showsFinished())}
					>
						<Text class={classes().finishedLabel()}>{t("started.finished")}</Text>
						<Text class={classes().finishedCount()}>{formatCount(finished().length)}</Text>
						<OpeningArrow isOpen={showsFinished()} />
					</BaseButton>
					<If when={showsFinished()}>
						<View class={classes().items()}>
							<Each of={finished()} key={({ identifier }) => identifier}>
								{drawItem}
							</Each>
						</View>
					</If>
				</View>
			</If>
		</>
	);

	const drawCosts = () => (
		<If when={costs().length > 0}>
			<View onLayout={({ bounds }) => costHeight.set(bounds.size.height)}>
				<Costs lines={costs()} />
			</View>
		</If>
	);

	const none = () => (
		<If
			when={emptyVariant() === "today"}
			else={
				<EmptyPage
					glyph={layersIcon}
					title={t("emptyState.started.title")}
					text={t("emptyState.started.text")}
					before={[t("emptyState.rail.chosen")]}
				/>
			}
		>
			<Text class={classes().none()}>{t("started.none")}</Text>
		</If>
	);

	return (
		<View testID="startedPanel" class={classes().base()} onLayout={({ bounds }) => height.set(bounds.size.height)}>
			<If
				when={SCROLLS_WHOLE}
				else={
					<>
						{drawOrigins()}
						<If when={groups()} else={none()}>
							{drawAsking()}
							<Scroll
								ref={(element) => (list = element)}
								class={classes().list()}
								fadingEdgeLength={12}
								contentClass={classes().listContent()}
							>
								{drawList()}
							</Scroll>
						</If>
						{drawCosts()}
					</>
				}
			>
				{/* It has no `fadingEdgeLength`, with which iOS keeps all that is inside from screen readers. */}
				<Scroll
					ref={(element) => {
						list = element;
						edges.keep(element);
					}}
					class={classes().list()}
					contentClass={classes().page()}
				>
					{drawOrigins()}
					<If when={groups()} else={none()}>
						{drawAsking()}
						<View class={classes().listContent()}>{drawList()}</View>
					</If>
					<View class={classes().pageEnd()}>{drawCosts()}</View>
				</Scroll>
				<If when={HAS_SOFT_EDGES}>
					<View ios={edges.over("top")} class={classes().header()} style={{ pointerEvents: "none" }} />
				</If>
			</If>
		</View>
	);
}
