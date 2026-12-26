import type { SessionSource } from "../sessions/source";
import type { Setting, SettingControlProperties, SettingsLink, SettingsPage } from "./pages";
import type { Project, RequestOutcome } from "jade-client";
import type { Accessor, Signal } from "nsh";

import { Button } from "@jade/components/button";
import { folderIcon, folderPlusIcon, foldersIcon, triangleAlertIcon } from "@jade/icons";
import { findGlyph } from "@jade/icons/names";
import { computed, platform, signal } from "nsh";
import { t } from "nsh/i18n";

import { ProjectMark } from "../components/atoms/project-mark";
import { SettingNote } from "../components/atoms/setting-note";
import { IconPage, IconPicker, nameIcon } from "../components/molecules/icon-picker";
import { ProjectColorPicker } from "../components/molecules/project-color-picker";
import { ProjectName } from "../components/molecules/project-name";
import { titleIcon } from "../icon-catalogue";
import { createDraftMemory } from "../plugins/draft-memory";
import { confirmRemoval } from "../remove-project-question";
import { explainFailure } from "../sessions/failures";
import { PROJECT_COLORS } from "../sessions/project-look";
import { follow } from "./follow";

export const PROJECTS_PAGE = "projects";

type ProjectPagesOptions = Pick<
	SessionSource,
	| "all"
	| "chooseProjectColor"
	| "chooseProjectIcon"
	| "isLoaded"
	| "newProject"
	| "projects"
	| "removeProject"
	| "renameProject"
> & {
	/** Whether the person wrote something in a session that they did not send. */
	hasDraft: (session: string) => boolean;

	/** Opens a page of the settings. */
	open: (page: string) => void;

	/** Leaves the page of a project that is gone, unless the person did. */
	leave: (page: string) => void;
};

type Drafts = ReturnType<typeof createDraftMemory>;

/** The page with every project of the host, and a page for each (T-0208). */
export function projectPages(options: ProjectPagesOptions): Accessor<SettingsPage[]> {
	const drafts = createDraftMemory();

	/** Why the first project is not there. With others, the row for a new one says it. */
	const problem = signal<string>();

	return computed(() => [
		listPage(options, drafts, problem),
		...options.projects().map((project) => projectPage(project, options, drafts)),
	]);
}

const pageOf = (project: Pick<Project, "identifier">) => `${PROJECTS_PAGE}/${project.identifier}`;

function listPage(options: ProjectPagesOptions, drafts: Drafts, problem: Signal<string | undefined>): SettingsPage {
	const projects = options.projects();

	const reason = () => (projects.length > 0 || options.isLoaded() ? "" : t("settings.projects.away"));

	/** What the page says while the host has none, with the button that the row for a new project has otherwise. */
	const empty = () => {
		if (projects.length > 0 || !options.isLoaded()) return undefined;

		const about = { glyph: foldersIcon, title: t("emptyState.projects.title") };

		// A phone cannot pick a folder of the computer.
		if (!platform.desktop) return { ...about, text: t("emptyState.projects.elsewhere") };

		return {
			...about,
			text: problem() ?? t("emptyState.projects.text"),
			actions: [
				{
					name: "addProject",
					label: t("settings.projects.add.choose"),
					symbol: "folder.badge.plus",
					glyph: folderPlusIcon,
					run: () => void addProject(options, (reason) => problem.set(reason)),
				},
			],
		};
	};

	return {
		identifier: PROJECTS_PAGE,
		icon: foldersIcon,
		title: () => t("settings.projects.title"),
		words: () => t("settings.projects.words"),
		sections: [
			{
				title: () => t("settings.projects.all"),
				description: reason,
				empty,
				settings: [
					...projects.map((project) => projectLink(project, drafts)),
					// A phone cannot pick a folder of the computer.
					...(platform.desktop ? [addSetting(options)] : []),
				],
			},
		],
	};
}

/** The row of a project: its mark, its name and its folder. */
function projectLink(project: Project, drafts: Drafts): SettingsLink {
	return {
		page: pageOf(project),
		title: () => project.name,
		description: () => project.folder,
		mark: () => <ProjectMark project={project} />,
		details: () => (
			<>
				<If when={!project.folderExists}>
					<SettingNote attention icon={triangleAlertIcon} text={t("settings.projects.missing")} />
				</If>
				<If when={drafts.hasProblem(project.identifier)}>
					<SettingNote attention icon={triangleAlertIcon} text={t("settings.projects.unsent")} />
				</If>
			</>
		),
		facts: () => [
			...(project.folderExists ? [] : [t("settings.projects.missing")]),
			...(drafts.hasProblem(project.identifier) ? [t("settings.projects.unsent")] : []),
		],
	};
}

type AddingOptions = Pick<ProjectPagesOptions, "newProject" | "open">;

/** Has the person pick a folder for a new project, and says what went wrong. */
async function addProject({ newProject, open }: AddingOptions, onProblem: (problem?: string) => void) {
	onProblem(undefined);

	const outcome = await newProject();

	if (outcome?.kind === "failed") return onProblem(explainFailure({ action: "project", reason: outcome.failure }));

	// It can be one that was there before, which the list alone would not say.
	if (outcome) open(pageOf(outcome.project));
}

function addSetting(options: ProjectPagesOptions): Setting {
	return {
		key: "add",
		title: () => t("settings.projects.add.label"),
		description: () => t("settings.projects.add.description"),
		control: (properties) => (
			<Button
				label={t("settings.projects.add.choose")}
				onPress={() => void addProject(options, properties.onProblem)}
			/>
		),
	};
}

function projectPage(project: Project, options: ProjectPagesOptions, drafts: Drafts): SettingsPage {
	const { identifier } = project;
	const current = () => options.projects().find((candidate) => candidate.identifier === identifier);

	const choose = async (
		chosen: Promise<RequestOutcome>,
		{ onProblem }: Pick<SettingControlProperties, "onProblem">,
	) => {
		onProblem();

		const outcome = await chosen;

		if (outcome.kind === "failed") onProblem(explainFailure({ action: "setting", reason: outcome.failure }));
	};

	const icon: Setting = {
		key: "icon",
		title: () => t("settings.projects.icon.label"),
		description: () => t("settings.projects.icon.description"),
		problem: () =>
			project.icon === undefined || findGlyph(project.icon)
				? undefined
				: t("settings.projects.icon.missing", { name: titleIcon(project.icon) }),
		ownPage: ({ onProblem }) => {
			const shown = () => current() ?? project;

			return {
				value: () => nameIcon(shown()),
				mark: () => <ProjectMark project={shown()} />,
				content: () => (
					<IconPage
						label={t("settings.projects.icon.label")}
						project={shown()}
						onPick={(picked) => void choose(options.chooseProjectIcon(identifier, picked), { onProblem })}
					/>
				),
			};
		},
		control: (properties) => {
			const shown = follow(current, project);

			return (
				<IconPicker
					label={properties.label}
					describedBy={properties.describedBy}
					project={shown()}
					onPick={(picked) => void choose(options.chooseProjectIcon(identifier, picked), properties)}
				/>
			);
		},
	};

	const color: Setting = {
		key: "color",
		isUnder: true,
		title: () => t("settings.projects.color.label"),
		description: () => t("settings.projects.color.description"),
		options: () => PROJECT_COLORS.map((each) => t(`settings.projects.color.${each}`)),
		control: (properties) => {
			const shown = follow(current, project);

			return (
				<ProjectColorPicker
					label={properties.label}
					describedBy={properties.describedBy}
					project={shown()}
					onPick={(picked) => void choose(options.chooseProjectColor(identifier, picked), properties)}
				/>
			);
		},
	};

	const name: Setting = {
		key: "name",
		title: () => t("settings.projects.name.label"),
		description: () => t("settings.projects.name.description"),
		control: (properties) => {
			const shown = follow(current, project);

			return (
				<ProjectName
					label={properties.label}
					describedBy={properties.describedBy}
					name={shown().name}
					takeDraft={(saved) => drafts.take(identifier, "name", saved)}
					onProblem={properties.onProblem}
					onChange={(value) => options.renameProject(identifier, value)}
				/>
			);
		},
	};

	const folder: Setting = {
		key: "folder",
		title: () => t("settings.projects.folder"),
		description: () => project.folder,
		problem: () => (project.folderExists ? undefined : t("settings.projects.missing")),
	};

	const removal: Setting = {
		key: "remove",
		title: () => t("settings.projects.remove.label"),
		description: () => t("settings.projects.remove.description"),
		action: ({ onProblem }) => ({
			label: () => t("settings.projects.remove.button"),
			isDestructive: true,
			run: createRemoval(project, options, onProblem),
		}),
		control: ({ onProblem }) => (
			<Button label={t("settings.projects.remove.button")} onPress={createRemoval(project, options, onProblem)} />
		),
	};

	return {
		identifier: pageOf(project),
		parent: PROJECTS_PAGE,
		icon: folderIcon,
		title: () => project.name,
		words: () => t("settings.projects.words"),
		sections: [
			{ title: () => t("settings.projects.mark"), settings: [icon, color] },
			{ title: () => t("settings.projects.project"), settings: [name, folder] },
			{ title: () => t("settings.projects.remove.section"), settings: [removal] },
		],
	};
}

/** Gives what takes a project out of Jade, once the person knows what goes with it. */
function createRemoval(
	removed: Project,
	options: ProjectPagesOptions,
	onProblem: SettingControlProperties["onProblem"],
): () => void {
	const isRunning = signal(false);

	const remove = async () => {
		const { all, hasDraft, leave, projects, removeProject } = options;
		const { identifier } = removed;

		// Another press while the first one still asks or runs would ask again.
		if (isRunning()) return;

		isRunning.set(true);
		onProblem();

		const sessions = all().filter((session) => session.projectIdentifier === identifier);
		const isConfirmed = await confirmRemoval({
			project: projects().find((project) => project.identifier === identifier)?.name ?? removed.name,
			sessions: sessions.length,
			unfinished: sessions.filter(({ state }) => state === "working" || state === "waiting").length,
			hasDrafts: sessions.some((session) => hasDraft(session.identifier)),
		});

		const outcome = isConfirmed ? await removeProject(identifier) : undefined;

		isRunning.set(false);

		if (outcome?.kind === "failed")
			return onProblem(explainFailure({ action: "removeProject", reason: outcome.failure }));

		if (outcome) leave(pageOf(removed));
	};

	return () => void remove();
}
