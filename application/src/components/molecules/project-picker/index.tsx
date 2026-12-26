import type { ProjectChoice } from "../../../sessions/choices";
import type { Project } from "jade-client";
import type { CommandItem, CommandRef } from "nsh/base";

import { Icon } from "@jade/components/icon";
import { plusIcon, searchIcon } from "@jade/icons";
import { announce, computed, effect, signal, Text, untracked, View } from "nsh";
import { Command, Popover } from "nsh/base";
import { t } from "nsh/i18n";

import { holdsWords, searchable } from "../../../search";
import { lookOf, nameProject } from "../../../sessions/state";
import { ProjectMark } from "../../atoms/project-mark";
import { createPickerRoom, PICKER_MARGIN } from "../../picker-room";
import { PickerButton } from "../picker-button";
import { ProjectOption } from "../project-option";
import { projectPickerClasses } from "./classes";
import { listHeight } from "./height";

const PROJECT = "project/";
const NONE = "none";
const NEW = "new";

type ProjectPickerProperties = {
	choice: ProjectChoice;

	/** The side of the button where the list opens. */
	placement: "top" | "bottom";

	/** The person chose something, and goes on to write. */
	onPick: () => void;
};

/** The project of a new session: a button, and a list with a search, no project at all and a new one. */
export function ProjectPicker(properties: ProjectPickerProperties) {
	let list: CommandRef | undefined;

	const isOpen = signal(false);
	const query = signal("");

	/** The row that Return chooses. */
	const marked = signal<string>();
	const listEnd = signal(0);
	const { room, place } = createPickerRoom();
	const classes = () => projectPickerClasses();
	const label = () => t("projectPicker.label", { project: nameProject(properties.choice.name) });

	const found = computed(() =>
		properties.choice.projects.filter(({ name, folder }) => holdsWords(searchable(`${name} ${folder}`), query())),
	);

	const offersNone = computed(() => holdsWords(searchable(t("project.none")), query()));

	/** Why no project shows, over what the person can choose all the same. */
	const status = () => {
		if (properties.choice.projects.length === 0) return t("projectPicker.empty");

		if (found().length > 0 || offersNone()) return undefined;

		return t("projectPicker.notFound", { search: query().trim() });
	};

	const detailOf = (project: Project) => (project.folderExists ? project.folder : t("projectPicker.missing"));

	const items = computed((): CommandItem[] => [
		...found().map((project) => ({
			id: PROJECT + project.identifier,
			// Screen readers read this and nothing that the row draws.
			label: `${project.name}, ${detailOf(project)}`,
			checked: project.identifier === properties.choice.project,
			disabled: !project.folderExists,
		})),
		...(offersNone()
			? [
					{
						id: NONE,
						label: `${t("project.none")}, ${t("projectPicker.none")}`,
						checked: properties.choice.project === undefined,
						group: status(),
					},
				]
			: []),
		{ id: NEW, label: t("projectPicker.create"), group: status() },
	]);

	/** Over the button the list grows up, so it keeps its height while a search narrows it, and the search never moves. */
	const wholeHeight = () => {
		const { projects } = properties.choice;

		return properties.placement === "top" ? listHeight(projects.length + 1, projects.length === 0, room()) : undefined;
	};

	const choose = (identifier: string) => {
		isOpen.set(false);
		properties.onPick();

		if (identifier === NEW) return properties.choice.create();

		properties.choice.pick(identifier === NONE ? undefined : identifier.slice(PROJECT.length));
	};

	// After a key, NSH highlights the first of the rows that were there before it, and keeps that row among the new ones.
	effect(() => {
		query();

		if (!untracked(isOpen)) return;

		const first = untracked(items).find((item) => !item.disabled);
		const text = untracked(status);

		if (first) list?.highlight(first.id);

		if (text) announce(text);
	});

	return (
		<Popover
			open={isOpen()}
			placement={properties.placement}
			align="start"
			offset={6}
			margin={PICKER_MARGIN}
			// The first Escape empties a search, as in every search of the application.
			closeOnEscape={query() === ""}
			onCancel={() => query.set("")}
			class={classes().place()}
			popupClass={classes().popup()}
			popupEndingClass={classes().popupEnding()}
			onOpenChange={({ open }) => {
				query.set("");
				isOpen.set(open);
			}}
			onOpen={() => list?.highlight(items().find((item) => item.checked)?.id ?? NEW)}
			onPosition={(position) => {
				place(position);
				listEnd.set(position.bounds.origin.x + position.bounds.size.width);
			}}
			trigger={
				<PickerButton
					testID="projectPicker"
					label={label()}
					open={isOpen()}
					placement={properties.placement}
					align="start"
				>
					<ProjectMark project={lookOf({ project: properties.choice.name, projectLook: properties.choice.look })} />
					<Text class={classes().name()}>{nameProject(properties.choice.name)}</Text>
				</PickerButton>
			}
		>
			<Command
				ref={(element) => (list = element)}
				items={items()}
				query={query()}
				// The search of NSH wants the words together, in their order and with their accents.
				filterable={false}
				separator={false}
				autoFocus
				placeholder={t("projectPicker.search")}
				searchAccessibilityLabel={t("projectPicker.search")}
				accessibilityLabel={t("projectPicker.results")}
				searchBarClass={classes().searchBar()}
				searchClass={classes().search()}
				listClass={classes().list()}
				listStyle={{
					minHeight: wholeHeight(),
					maxHeight: wholeHeight() ?? listHeight(items().length - 1, status() !== undefined, room()),
				}}
				groupClass={classes().status()}
				itemClass={classes().item()}
				searchPrefix={<Icon glyph={searchIcon} size={14} class={classes().searchIcon()} />}
				renderItem={({ id }) => {
					const project = () => properties.choice.projects.find(({ identifier }) => PROJECT + identifier === id);
					const detail = () => {
						const shown = project();

						return shown ? detailOf(shown) : t("projectPicker.none");
					};

					return (
						<View class={classes().option()}>
							<If
								when={id !== NEW}
								else={
									<>
										<Icon glyph={plusIcon} class={classes().mark()} />
										<Text class={classes().title()}>{t("projectPicker.create")}</Text>
									</>
								}
							>
								<ProjectOption
									project={project()}
									title={nameProject(project()?.name)}
									detail={detail()}
									marked={isOpen() && marked() === id}
									listEnd={listEnd()}
								/>
							</If>
						</View>
					);
				}}
				onHighlightChange={({ highlighted }) => marked.set(highlighted ?? undefined)}
				onQueryChange={(change) => query.set(change.query)}
				onCancel={() => isOpen.set(false)}
				onSelect={({ id }) => choose(id)}
			/>
		</Popover>
	);
}
