import type { ModelChoice } from "../../../sessions/choices";
import type { ModelGroup, ModelLine } from "../../../sessions/model-lines";
import type { Place } from "./list-scroll";
import type { ModelGroups } from "./model-groups";
import type { InputRef } from "nsh";

import { Field } from "@jade/components/field";
import { Icon } from "@jade/components/icon";
import { searchIcon } from "@jade/icons";
import { announce, cleanup, computed, effect, keymap, linkedSignal, Scroll, signal, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { FAVORITES } from "../../../sessions/model-lines";
import { isReady } from "../../../sessions/starting";
import { DOUBLE_PRESS_MILLISECONDS } from "../../double-press";
import { AgentNeed } from "../agent-need";
import { RefreshAgents } from "../refresh-agents";
import { agentPickerClasses } from "./classes";
import { GroupHeading, nameGroup } from "./group-heading";
import { createListScroll } from "./list-scroll";
import { ModelRow } from "./model-row";
import { LINE } from "./placing";

/** How many stops Page Up and Page Down pass. */
const PAGE = 8;

type ModelListProperties = {
	choice: ModelChoice;
	groups: ModelGroups;
	height: number;
	searchRef: (input: InputRef) => void;

	/** Gives what empties the search, for the Escape of the panel. */
	clearRef: (clear: () => void) => void;

	/** Whether something is in the search. */
	onQueryChange: (hasQuery: boolean) => void;
};

/** Where an arrow stops: a heading, or a line in a group. A favorite has a line in two of them. */
type Stop = { identifier: string; group: ModelGroup; line?: ModelLine };

const stopOfGroup = (group: ModelGroup) => `group/${group.identifier}`;
const stopOfLine = (group: ModelGroup, line: ModelLine) => `line/${group.identifier}/${line.key}`;

/**
 * The search, and the models under the names of their agents. The keyboard stays in the search. Up and Down go through the
 * headings and the lines, Left and Right fold a heading and change the level of a line, and Return takes a line.
 */
export function ModelList(properties: ModelListProperties) {
	const scroll = createListScroll(() => properties.height);

	/** When the lines moved under the pointer. */
	let movedAt = 0;

	const stopPlaces = new Map<string, Place>();

	const classes = () => agentPickerClasses();
	const model = properties.groups;
	const hasKeyboard = signal(false);

	const stops = computed((): Stop[] =>
		model
			.groups()
			.flatMap((group) => [
				...(model.hasHeadings() && !model.isSearching() ? [{ identifier: stopOfGroup(group), group }] : []),
				...group.lines.flatMap((line) =>
					isReady(line.agent) ? [{ identifier: stopOfLine(group, line), group, line }] : [],
				),
			]),
	);

	/** What Return takes: the model that runs, and with a search the first one that it found. */
	const marked = linkedSignal(() => {
		const found = model.query().trim() === "" ? undefined : stops().at(0);
		const taken = stops().find(({ group, line }) => line && group.identifier !== FAVORITES && model.isTaken(line));

		return (found ?? taken ?? stops().at(0))?.identifier;
	});

	/** The level that the person went to in the marked line. It is over once the session runs with something else. */
	const running = () =>
		`${properties.choice.agent}/${properties.choice.model?.value}/${properties.choice.effort?.value}`;
	const went = signal<{ stop: string; level: number; during: string }>();
	const pointed = (stop: string) => {
		const way = went();

		return way?.stop === stop && way.during === running() ? way.level : undefined;
	};

	const point = (stop: string, level: number | undefined) =>
		went.set(level === undefined ? undefined : { stop, level, during: running() });

	const mark = (stop: string) => {
		if (stop === marked()) return;

		went.set(undefined);
		marked.set(stop);
	};

	/** Scrolls no more than it takes to have a stop in sight, under the heading that stays at the top. */
	const reveal = ({ identifier, group, line }: Stop) => {
		const place = stopPlaces.get(identifier);
		const top = scroll.topOf(group) + (line ? (place?.top ?? 0) : 0);
		const height = place?.height ?? LINE;
		const covered = line && model.hasHeadings() ? LINE : 0;

		if (top - covered < scroll.offset()) return scroll.scrollTo(top - covered);

		if (top + height > scroll.offset() + properties.height) scroll.scrollTo(top + height - properties.height);
	};

	const move = (step: number) => {
		const all = stops();

		if (all.length === 0) return;

		const index = all.findIndex(({ identifier }) => identifier === marked());
		const isPage = Math.abs(step) > 1;
		const next = isPage
			? Math.max(0, Math.min(all.length - 1, index + step))
			: (index + step + all.length) % all.length;

		const stop = all[next];
		mark(stop.identifier);
		reveal(stop);
		announce(nameStop(stop));
	};

	const levelIn = (stop: string, line: ModelLine) => pointed(stop) ?? model.levelOf(line);

	const nameStop = ({ identifier, group, line }: Stop) => {
		if (!line) return nameGroup(group);

		return [line.model.name, line.model.efforts?.[levelIn(identifier, line) ?? -1]?.name].filter(Boolean).join(", ");
	};

	const fold = (group: ModelGroup, isFolded: boolean) => {
		if (group.isOpen === !isFolded) return;

		scroll.expect(isFolded ? undefined : group.identifier);
		model.fold(group.identifier, isFolded);

		// The mark was maybe on a line that is gone.
		marked.set(stopOfGroup(group));
	};

	const current = () => stops().find(({ identifier }) => identifier === marked());

	/** Left and Right. */
	const turn = (step: number) => {
		const stop = current();

		if (!stop) return;

		if (!stop.line) return fold(stop.group, step < 0);

		const levels = stop.line.model.efforts ?? [];

		if (levels.length === 0) return;

		const level = Math.max(0, Math.min(levels.length - 1, (levelIn(stop.identifier, stop.line) ?? 0) + step));
		point(stop.identifier, level);
		announce(levels[level].name);
	};

	const choose = (stop: Stop | undefined) => {
		if (!stop) return;

		if (!stop.line) return fold(stop.group, stop.group.isOpen);

		model.take(stop.line, levelIn(stop.identifier, stop.line));
	};

	effect(() => {
		if (!hasKeyboard()) return;

		const bindings = {
			up: () => move(-1),
			down: () => move(1),
			pageup: () => move(-PAGE),
			pagedown: () => move(PAGE),

			// Also with a text in the search. Option and Command with an arrow still move the caret in it.
			left: () => turn(-1),
			right: () => turn(1),
			"mod+d": () => {
				const line = current()?.line;

				if (line) model.toggleFavorite(line);
			},
		};

		cleanup(keymap.bind(bindings, { when: "always" }));
	});

	const placeGroup = (group: ModelGroup, place: Place) => {
		if (scroll.place(group, place)) movedAt = Date.now();
	};

	const search = (text: string) => {
		model.query.set(text);
		properties.onQueryChange(text !== "");
		went.set(undefined);
		scroll.scrollTo(0);

		const first = stops().at(0);
		announce(first ? nameStop(first) : emptyText());
	};

	properties.clearRef(() => {
		if (model.query() !== "") search("");
	});

	const emptyText = () => t("agentPicker.notFound", { search: model.query().trim() });

	return (
		<View class={classes().models()} onFocusIn={() => hasKeyboard.set(true)} onFocusOut={() => hasKeyboard.set(false)}>
			<Field
				ref={properties.searchRef}
				value={model.query()}
				label={t("agentPicker.search")}
				placeholder={t("agentPicker.search")}
				start={<Icon glyph={searchIcon} size={14} class={classes().searchIcon()} />}
				edge="none"
				class={classes().searchBar()}
				inputClass={classes().search()}
				verbatim
				onChange={search}
				onSubmit={() => choose(current())}
			/>
			<Scroll
				ref={scroll.keep}
				role="listbox"
				accessibilityLabel={t("modelPicker.models")}
				class={classes().list()}
				contentClass={classes().listInside()}
				style={{ height: properties.height }}
				onScroll={scroll.follow}
			>
				<Each of={model.groups()} key={(group) => group.identifier}>
					{(group) => (
						<View
							role="group"
							accessibilityLabel={group().agent?.name ?? t("agentPicker.favorites")}
							onLayout={({ bounds }) => placeGroup(group(), { top: bounds.origin.y, height: bounds.size.height })}
						>
							<If when={model.hasHeadings()}>
								<GroupHeading
									group={group()}
									isFixed={model.isSearching()}
									isMarked={marked() === stopOfGroup(group())}
									onMark={() => {
										if (!model.isSearching()) mark(stopOfGroup(group()));
									}}
									onFold={(isFolded) => fold(group(), isFolded)}
								/>
							</If>
							<Each of={group().lines} key={(line) => line.key}>
								{(line) => {
									const stop = () => stopOfLine(group(), line());

									return (
										<ModelRow
											line={line()}
											hasMark={group().identifier === FAVORITES}
											isMarked={marked() === stop()}
											isTaken={model.isTaken(line())}
											isFavorite={model.isFavorite(line())}
											level={levelIn(stop(), line())}
											isPointed={pointed(stop()) !== undefined}
											isChanging={model.isPicking(line())}
											onMark={() => mark(stop())}
											onPoint={(level) => point(stop(), level)}
											onTake={(level) => {
												// The second press of a double one was meant for the heading that was there.
												if (Date.now() - movedAt > DOUBLE_PRESS_MILLISECONDS) model.take(line(), level);
											}}
											onFavorite={() => model.toggleFavorite(line())}
											onPlace={(place) => stopPlaces.set(stop(), place)}
										/>
									);
								}}
							</Each>
							<If when={group().isOpen && !model.isSearching() ? needOf(group()) : undefined}>
								{(agent) => (
									<>
										<AgentNeed agent={agent()} class={classes().need()} />
										<If when={properties.choice.refresh}>
											{(refresh) => <RefreshAgents refresh={refresh()} class={classes().refresh()} />}
										</If>
									</>
								)}
							</If>
							<If when={group().isOpen && group().count === 0 && group().identifier === FAVORITES}>
								<Text class={classes().empty()}>{t("agentPicker.noFavorites")}</Text>
							</If>
						</View>
					)}
				</Each>
				<If when={model.groups().length === 0}>
					<Text class={classes().empty()}>{emptyText()}</Text>
				</If>
			</Scroll>
		</View>
	);
}

/** The agent of a group when it cannot start, which says what it needs under its models. */
function needOf({ agent }: ModelGroup) {
	return agent && !isReady(agent) ? agent : undefined;
}
