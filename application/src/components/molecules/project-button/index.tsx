import type { ProjectChoice } from "../../../sessions/choices";
import type { MenuButtonItem } from "nsh/base";

import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { chevronDownIcon } from "@jade/icons";
import { computed, signal, Text } from "nsh";
import { t } from "nsh/i18n";

import { holdsWords, searchable } from "../../../search";
import { nameProject } from "../../../sessions/state";
import { ListBar } from "../../atoms/list-bar";
import { ProjectMark } from "../../atoms/project-mark";
import { SystemButton } from "../../atoms/system-button";
import { ChoiceSheet } from "../choice-sheet";
import { projectButtonClasses } from "./classes";

/** A menu with more projects than this is longer than a screen shows at once. */
const PROJECTS_IN_MENU = 8;

const PROJECT = "project/";
const NONE = "none";

type ProjectButtonProperties = {
	choice: ProjectChoice;

	/** Where it sits in its parent, as classes of layout. */
	class?: string;
};

/**
 * The project of a new session on a phone, in a button that opens a menu, or a sheet with a search when there are many. A
 * phone cannot pick a folder of the computer, so it offers no new project.
 */
export function ProjectButton(properties: ProjectButtonProperties) {
	const isOpen = signal(false);
	const search = signal("");
	const pick = (item: string) => properties.choice.pick(item === NONE ? undefined : item.slice(PROJECT.length));

	const menu = (): MenuButtonItem[] | undefined => {
		const { projects, project: picked } = properties.choice;

		if (projects.length > PROJECTS_IN_MENU) return undefined;

		return [
			{
				id: "projects",
				label: "",
				inline: true,
				singleSelection: true,
				items: projects.map(({ identifier, name, folderExists }) => ({
					id: PROJECT + identifier,
					label: name,
					subtitle: folderExists ? undefined : t("projectPicker.missing"),
					checked: identifier === picked,
					disabled: !folderExists,
				})),
			},
			{ id: NONE, label: t("project.none"), subtitle: t("projectPicker.none"), checked: picked === undefined },
		];
	};

	const found = computed(() =>
		properties.choice.projects.filter(({ name, folder }) => holdsWords(searchable(`${name} ${folder}`), search())),
	);

	const close = () => {
		isOpen.set(false);
		search.set("");
	};

	const choose = (project: string | undefined) => {
		properties.choice.pick(project);
		close();
	};

	return (
		<>
			<SystemButton
				testID="projectPicker"
				tone="glass"
				label={t("projectPicker.label", { project: nameProject(properties.choice.name) })}
				title={nameProject(properties.choice.name)}
				symbol="folder"
				glyph={chevronDownIcon}
				menu={menu()}
				class={properties.class}
				onSelect={pick}
				onPress={() => isOpen.set(true)}
			/>
			<ChoiceSheet title={t("projectPicker.results")} open={isOpen()} onClose={close}>
				<ListBar search={search()} placeholder={t("projectPicker.search")} onSearch={(text) => search.set(text)} />
				<If
					when={found().length > 0}
					else={
						<Text class={projectButtonClasses().none()}>
							{t("projectPicker.notFound", { search: search().trim() })}
						</Text>
					}
				>
					<SegmentedList singleChoice label={t("projectPicker.results")}>
						<Each of={found()} key={(project) => project.identifier}>
							{(project) => (
								<SegmentedListItem
									title={project().name}
									detail={project().folderExists ? project().folder : t("projectPicker.missing")}
									leading={<ProjectMark project={project()} />}
									checked={project().identifier === properties.choice.project}
									onChange={() => {
										if (project().folderExists) choose(project().identifier);
									}}
								/>
							)}
						</Each>
					</SegmentedList>
				</If>
				<SegmentedList singleChoice label={t("project.none")}>
					<SegmentedListItem
						title={t("project.none")}
						detail={t("projectPicker.none")}
						checked={properties.choice.project === undefined}
						onChange={() => choose(undefined)}
					/>
				</SegmentedList>
			</ChoiceSheet>
		</>
	);
}
