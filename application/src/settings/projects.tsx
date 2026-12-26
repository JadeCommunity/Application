import type { SessionSource } from "../sessions/source";
import type { Setting, SettingControlProperties, SettingsLink, SettingsPage } from "./pages";
import type { Project, RequestOutcome } from "jade-client";
import type { Accessor } from "nsh";

import { Button } from "@jade/components/button";
import { folderIcon, folderPlusIcon, foldersIcon, triangleAlertIcon } from "@jade/icons";
import { findGlyph } from "@jade/icons/names";
import { computed, signal } from "nsh";
import { t } from "nsh/i18n";

import { ProjectMark } from "../components/atoms/project-mark";
import { SettingNote } from "../components/atoms/setting-note";
import { IconPicker } from "../components/molecules/icon-picker";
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

	return computed(() => [
		listPage(options, drafts),
		...options.projects().map((project) => projectPage(project, options, drafts)),
	]);
}

const pageOf = (project: Pick<Project, "identifier">) => `${PROJECTS_PAGE}/${project.identifier}`;

function listPage(options: ProjectPagesOptions, drafts: Drafts): SettingsPage {
	const projects = options.projects();

	const reason = () => {
		if (projects.length > 0) return "";

		return t(options.isLoaded() ? "settings.projects.none" : "settings.projects.away");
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
				settings: [...projects.map((project) => projectLink(project, drafts)), addSetting(options)],
				empty: () =>
					projects.length === 0 && options.isLoaded()
						? {
								glyph: foldersIcon,
								title: t("emptyState.projects.title"),
								text: t("emptyState.projects.text"),
								after: [t("emptyState.rail.firstSession")],
								actions: [
									{
										label: t("settings.projects.add.choose"),
										glyph: folderPlusIcon,
										symbol: "folder.badge.plus",
										run: () => void options.newProject(),
									},
								],
							}
						: undefined,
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
	};
}

function addSetting({ newProject, open }: ProjectPagesOptions): Setting {
	const add = async ({ onProblem }: SettingControlProperties) => {
		onProblem();

		const outcome = await newProject();

		if (outcome?.kind === "failed") return onProblem(explainFailure({ action: "project", reason: outcome.failure }));

		// It can be one that was there before, which the list alone would not say.
		if (outcome) open(pageOf(outcome.project));
	};

	return {
		key: "add",
		title: () => t("settings.projects.add.label"),
		description: () => t("settings.projects.add.description"),
		control: (properties) => <Button label={t("settings.projects.add.choose")} onPress={() => void add(properties)} />,
	};
}

function projectPage(project: Project, options: ProjectPagesOptions, drafts: Drafts): SettingsPage {
	const { identifier } = project;
	const current = () => options.projects().find((candidate) => candidate.identifier === identifier);

	const choose = async (chosen: Promise<RequestOutcome>, { onProblem }: SettingControlProperties) => {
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
		control: (properties) => <RemoveProject project={project} options={options} onProblem={properties.onProblem} />,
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

type RemoveProjectProperties = Pick<SettingControlProperties, "onProblem"> & {
	project: Project;
	options: ProjectPagesOptions;
};

/** The button that takes a project out of Jade, once the person knows what goes with it. */
function RemoveProject(properties: RemoveProjectProperties) {
	const isRunning = signal(false);

	const remove = async () => {
		const { all, hasDraft, leave, projects, removeProject } = properties.options;
		const { identifier } = properties.project;

		// Another press while the first one still asks or runs would ask again.
		if (isRunning()) return;

		isRunning.set(true);
		properties.onProblem();

		const sessions = all().filter((session) => session.projectIdentifier === identifier);
		const isConfirmed = await confirmRemoval({
			project: projects().find((project) => project.identifier === identifier)?.name ?? properties.project.name,
			sessions: sessions.length,
			unfinished: sessions.filter(({ state }) => state === "working" || state === "waiting").length,
			hasDrafts: sessions.some((session) => hasDraft(session.identifier)),
		});

		const outcome = isConfirmed ? await removeProject(identifier) : undefined;

		isRunning.set(false);

		if (outcome?.kind === "failed")
			return properties.onProblem(explainFailure({ action: "removeProject", reason: outcome.failure }));

		if (outcome) leave(pageOf(properties.project));
	};

	return <Button label={t("settings.projects.remove.button")} onPress={() => void remove()} />;
}
