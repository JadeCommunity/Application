import type { ProjectLook } from "../../../sessions/project-look";
import type { CatalogueIcon, Glyph } from "@jade/icons";
import type { InputRef, ListRef, ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { createScrollExtent } from "@jade/components/scroll-extent";
import { SearchField } from "@jade/components/search-field";
import { chevronsUpDownIcon } from "@jade/icons";
import { findGlyph } from "@jade/icons/names";
import { announce, cleanup, computed, keymap, linkedSignal, List, platform, signal, Text, View } from "nsh";
import { Button, Popover } from "nsh/base";
import { t } from "nsh/i18n";

import { findIcons, loadIcons, titleIcon } from "../../../icon-catalogue";
import { formatCount, formatInitial } from "../../../sessions/format";
import { ProjectMark } from "../../atoms/project-mark";
import { createPickerRoom, PICKER_MARGIN } from "../../picker-room";
import { iconPickerClasses } from "./classes";

/** The cells of the grid. A finger needs larger ones. */
const CELL = platform.desktop ? 36 : 44;
const COLUMNS = platform.desktop ? 8 : 7;

/** The rows that show, with half of one more to say that the grid goes on. */
const ROWS = 6.5;

/** The space around the cells, the edge of the popup, and what stands over and under the grid with its lines. */
const PADDING = 4;
const EDGE = 1;
const AROUND = 74;

/** The search and the name over and under a grid that has a page. */
const AROUND_IN_PAGE = 90;

const WIDTH = COLUMNS * CELL + 2 * (PADDING + EDGE);

type IconPickerProperties = {
	/** What the choice is about, for screen readers. */
	label: string;

	/** The element whose text screen readers read after the label. */
	describedBy?: ViewRef | null;

	/** The project whose mark the icon is for. */
	project: ProjectLook;

	/** The person chose an icon by its name, or the letter without one. */
	onPick: (icon?: string) => void;
};

/** What a cell of the grid stands for. The letter has no name. */
type Cell = { name?: string; glyph?: Glyph; title: string };

const nameLetter = ({ name }: ProjectLook) => t("settings.projects.icon.letter", { letter: formatInitial(name) });

/** The name of the icon that a project has, which is a letter without one. */
export function nameIcon(project: ProjectLook): string {
	const { icon } = project;

	return icon !== undefined && findGlyph(icon) ? titleIcon(icon) : nameLetter(project);
}

/** The icons of the catalogue, once they are there. */
function createIcons() {
	const icons = signal<readonly CatalogueIcon[]>();
	const hasFailed = signal(false);

	const load = async () => {
		if (icons()) return;

		try {
			icons.set(await loadIcons());
			hasFailed.set(false);
		} catch {
			hasFailed.set(true);
		}
	};

	void load();

	return { icons, hasFailed, load };
}

/** The grid with a search over a whole page, as a phone has it. */
export function IconPage(properties: Pick<IconPickerProperties, "label" | "project" | "onPick">) {
	const { icons, hasFailed } = createIcons();
	const query = signal("");
	const height = signal(0);

	return (
		<View class={iconPickerClasses().page()} onLayout={({ bounds }) => height.set(bounds.size.height)}>
			<IconGrid
				label={properties.label}
				letter={{ title: nameLetter(properties.project) }}
				project={properties.project}
				icons={icons()}
				hasFailed={hasFailed()}
				query={query()}
				onQueryChange={(text) => query.set(text)}
				height={Math.max(CELL, height() - AROUND_IN_PAGE)}
				searchRef={() => {}}
				onPick={properties.onPick}
			/>
		</View>
	);
}

/** The choice of the icon of a project: the letter of its name, or any icon of Lucide, in a grid with a search. */
export function IconPicker(properties: IconPickerProperties) {
	const isOpen = signal(false);
	const query = signal("");

	// The page of a project reads them, so that they are there when the person opens the grid.
	const { icons, hasFailed, load } = createIcons();
	const { room, place } = createPickerRoom();
	const classes = () => iconPickerClasses({ touch: !platform.desktop });
	let search: InputRef | undefined;

	const letter = () => nameLetter(properties.project);
	const chosen = () => nameIcon(properties.project);

	const pick = (icon?: string) => {
		isOpen.set(false);

		if (icon !== properties.project.icon) properties.onPick(icon);
	};

	return (
		<Popover
			open={isOpen()}
			placement="bottom"
			align="end"
			offset={4}
			margin={PICKER_MARGIN}
			popupClass={classes().popup()}
			popupEndingClass={classes().popupEnding()}
			popupStyle={{ width: WIDTH }}
			// The first Escape empties a search, as in every search of the application.
			closeOnEscape={query() === ""}
			onCancel={() => query.set("")}
			onOpenChange={({ open }) => {
				if (open) void load();

				query.set("");

				isOpen.set(open);
			}}
			onOpen={() => {
				// On a phone the caret brings the keyboard, which would cover the grid.
				if (platform.desktop) search?.focus();
			}}
			onPosition={place}
			trigger={
				<Button
					testID="iconPicker"
					accessibilityLabel={`${properties.label}: ${chosen()}`}
					accessibilityDescribedBy={properties.describedBy}
					class={classes().trigger()}
				>
					<ProjectMark project={properties.project} />
					<Text class={classes().name()}>{chosen()}</Text>
					<Icon glyph={chevronsUpDownIcon} size={14} class={classes().chevron()} />
				</Button>
			}
		>
			<IconGrid
				label={properties.label}
				letter={{ title: letter() }}
				project={properties.project}
				icons={icons()}
				hasFailed={hasFailed()}
				query={query()}
				onQueryChange={(text) => query.set(text)}
				height={Math.min(ROWS * CELL + PADDING, (room() ?? Number.POSITIVE_INFINITY) - AROUND)}
				searchRef={(input) => (search = input)}
				onPick={pick}
			/>
		</Popover>
	);
}

type IconGridProperties = Pick<IconPickerProperties, "label" | "project" | "onPick"> & {
	letter: Cell;

	/** The icons, once they are there. */
	icons?: readonly CatalogueIcon[];
	hasFailed: boolean;
	query: string;
	onQueryChange: (query: string) => void;
	height: number;
	searchRef: (input: InputRef) => void;
};

/** What the popup holds. It is made each time that it opens. */
function IconGrid(properties: IconGridProperties) {
	let list: ListRef | undefined;
	const extent = createScrollExtent("vertical");
	let offset = 0;

	const query = () => properties.query;
	const classes = iconPickerClasses;

	// The host can have a name of before, which draws the same.
	const isChosen = (cell: Cell) => cell.glyph === findGlyph(properties.project.icon ?? "");

	// Without a search, the letter and the chosen icon are the first two, so that neither is far down among all of them.
	const cells = computed((): Cell[] => {
		const found = findIcons(properties.icons ?? [], query());

		if (query().trim() !== "") return found;

		return [properties.letter, ...found.filter(isChosen), ...found.filter((cell) => !isChosen(cell))];
	});

	/** The cell that Return chooses: the chosen one first, and the best one of a search. */
	const marked = linkedSignal(() => (query().trim() === "" ? Math.max(0, cells().findIndex(isChosen)) : 0));

	/** Scrolls no more than it takes to have the whole row of a cell in sight. */
	const reveal = (index: number) => {
		const top = Math.floor(index / COLUMNS) * CELL;
		const bottom = top + CELL + 2 * PADDING;

		if (top < offset) return list?.scrollToOffset({ offset: top, animated: false });

		if (bottom > offset + properties.height)
			list?.scrollToOffset({ offset: bottom - properties.height, animated: false });
	};

	const move = (step: number) => {
		const last = cells().length - 1;
		const next = marked() + step;

		// A step past the end goes to the last one from a row before it, and is none in the last row.
		if (last < 0 || next < 0 || (next > last && Math.floor(marked() / COLUMNS) === Math.floor(last / COLUMNS))) return;

		marked.set(Math.min(next, last));
		reveal(marked());
		announce(cells()[marked()].title);
	};

	const page = () => COLUMNS * Math.max(1, Math.floor(properties.height / CELL) - 1);

	// The keyboard stays in the search. All the arrows move in the grid, because with a search the right one can be in any
	// column.
	for (const [key, step] of [
		["left", () => -1],
		["right", () => 1],
		["up", () => -COLUMNS],
		["down", () => COLUMNS],
		["pageup", () => -Math.min(page(), marked() - (marked() % COLUMNS))],
		["pagedown", page],
	] as const)
		cleanup(keymap.bind(key, () => move(step()), { when: "always" }));

	const pick = (cell: Cell | undefined) => {
		if (cell) properties.onPick(cell.name);
	};

	const change = (text: string) => {
		properties.onQueryChange(text);
		offset = 0;
		list?.scrollToOffset({ offset: 0, animated: false });

		const count = cells().length;
		announce(count === 0 ? t("settings.projects.icon.empty", { search: text.trim() }) : foundText(count));
	};

	return (
		<>
			<SearchField
				ref={properties.searchRef}
				value={query()}
				label={t("settings.projects.icon.search")}
				placeholder={t("settings.projects.icon.placeholder")}
				clearLabel={t("settings.projects.icon.clear")}
				class={classes().search()}
				onChange={change}
				onSubmit={() => pick(cells().at(marked()))}
			/>
			<List
				ref={(element) => (list = element)}
				scrollable={extent.scrollable()}
				each={cells()}
				numColumns={COLUMNS}
				estimatedItemSize={CELL}
				role="listbox"
				accessibilityLabel={properties.label}
				class={classes().list()}
				contentClass={classes().listContent()}
				style={{ height: properties.height }}
				empty={
					<Text class={classes().empty()}>
						{properties.hasFailed
							? t("settings.projects.icon.failed")
							: t("settings.projects.icon.empty", { search: query().trim() })}
					</Text>
				}
				onLayout={({ bounds }) => extent.setViewport(bounds.size)}
				onContentSizeChange={({ size }) => extent.setContent(size)}
				onScroll={({ offset: next }) => (offset = next.y)}
			>
				{(cell, index) => (
					<View
						role="option"
						accessibilityLabel={cell().title}
						accessibilityState={{ selected: isChosen(cell()) }}
						focusable={false}
						class={classes({ marked: marked() === index(), chosen: isChosen(cell()) }).cell()}
						style={{ height: CELL }}
						onMouseEnter={() => marked.set(index())}
						onPress={() => pick(cell())}
					>
						<If when={cell().glyph} else={<ProjectMark project={{ ...properties.project, icon: undefined }} />}>
							{(glyph) => <Icon glyph={glyph()} size={20} class={classes().glyph()} />}
						</If>
					</View>
				)}
			</List>
			<View accessibilityElementsHidden class={classes().footer()}>
				<Text testID="iconName" class={classes().footerName()}>
					{cells().at(marked())?.title}
				</Text>
			</View>
		</>
	);
}

/** How many icons a search found, for screen readers. */
function foundText(count: number): string {
	return count === 1
		? t("settings.projects.icon.found.one")
		: t("settings.projects.icon.found.several", { count: formatCount(count) });
}
