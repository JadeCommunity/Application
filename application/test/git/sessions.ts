import type { ChangedFile, ChangedFolder, ProjectPlaces } from "../../src/components/git/git-tools";
import type { SampleSession } from "../../src/sessions/samples";
import type { Project, TranscriptEntry } from "jade-client";

import { agentMessage, personMessage } from "../../src/sessions/messages";
import changes from "./changes.json";

// The changes are real ones of the repositories of Jade. What the sessions say and when they do it is made up.

const WORKSPACE = "/Users/carlos/Developer/Jade";

export const projects: Project[] = [
	{ identifier: "jade", name: "Jade", folder: WORKSPACE, folderExists: true, icon: "gem", color: "green" },
	{
		identifier: "host",
		name: "Host",
		folder: `${WORKSPACE}/Host`,
		folderExists: true,
		icon: "server",
		color: "orange",
	},
	{
		identifier: "application",
		name: "Application",
		folder: `${WORKSPACE}/Application`,
		folderExists: true,
		icon: "app-window-mac",
		color: "blue",
	},
	{
		identifier: "documentation",
		name: "Documentation",
		folder: `${WORKSPACE}/Documentation`,
		folderExists: true,
		icon: "book-open",
		color: "purple",
	},
];

const run = (identifier: string, title: string, output: string, status: "completed" | "running" = "completed") =>
	({
		type: "toolCall",
		identifier,
		title,
		category: "execute",
		status,
		content: output === "" ? [] : [{ type: "text", text: output }],
		locations: [],
		command: { text: title },
	}) satisfies TranscriptEntry;

const edit = (file: ChangedFile, folder: string): TranscriptEntry[] => {
	const path = `${folder}/${file.path}`;

	return [
		{
			type: "toolCall",
			identifier: path,
			title: `Edit ${path}`,
			category: "edit",
			status: "completed",
			content: [],
			locations: [path],
		},
		{ type: "diff", identifier: path, toolCall: path, path, oldText: file.oldText, newText: file.newText ?? "" },
	];
};

const files = changes as Record<keyof typeof changes, ChangedFile[]>;
const withText = (list: ChangedFile[]) => list.filter(({ newText }) => newText !== undefined);

const backupFolder = `${WORKSPACE}/Worktrees/Host/T-0234-copy-before-migration`;

export const sessions: SampleSession[] = [
	{
		identifier: "backup",
		project: "Host",
		title: "Copiar o banco antes de migrar",
		host: "MacBook Pro",
		agent: "pi",
		state: "active",
		ageMinutes: 3,
		linesAdded: 576,
		linesRemoved: 13,
		usage: { usedTokens: 96_400, contextWindow: 200_000, cost: { amount: 2.18, currency: "USD" } },
		transcript: [
			{
				...run("worktree", "Worktree T-0234-copy-before-migration criado em 13 s", ""),
				category: "other",
				command: undefined,
				content: [
					{
						type: "text",
						text: `git twig new -b T-0234-copy-before-migration ${backupFolder}\ndevenv allow\ndevenv shell -- true\n\nA branch começa em main, 3089b8c.`,
					},
				],
			},
			personMessage("1", "Antes de migrar o banco, o host precisa guardar uma cópia do que estava lá."),
			...withText(files.backup).flatMap((file) => edit(file, backupFolder)),
			run("test", "cargo gc nextest run --package jade-host session_store", "41 tests run: 41 passed"),
			agentMessage(
				"2",
				"O host agora copia o banco antes de migrar, e as migrações são uma transação só. Quando a cópia falha, ele não abre o banco e diz por quê.\n\nAinda não abri o pull request.",
			),
		],
	},
	{
		identifier: "looks",
		project: "Jade",
		title: "Ícone e cor para cada projeto",
		host: "MacBook Pro",
		agent: "pi",
		state: "active",
		ageMinutes: 12,
		linesAdded: 462,
		linesRemoved: 23,
		usage: { usedTokens: 121_000, contextWindow: 200_000, cost: { amount: 4.02, currency: "USD" } },
		transcript: [
			personMessage("1", "Cada projeto precisa ter um ícone e uma cor que eu escolho."),
			run("worktree-host", "git twig new -b T-0208-project-look Worktrees/Host/T-0208-project-look", ""),
			run("worktree-application", "git twig new -b T-0208-project-look Worktrees/Application/T-0208-project-look", ""),
			...withText(files.host).flatMap((file) => edit(file, `${WORKSPACE}/Worktrees/Host/T-0208-project-look`)),
			...withText(files.application).flatMap((file) =>
				edit(file, `${WORKSPACE}/Worktrees/Application/T-0208-project-look`),
			),
			...withText(files.database).flatMap((file) => edit(file, `${WORKSPACE}/Database`)),
			agentMessage(
				"2",
				"O host guarda o ícone e a cor, e o aplicativo os desenha. Atualizei também a tarefa no banco de planejamento.\n\nSão dois pull requests, um em Host e um em Application.",
			),
		],
	},
	{
		identifier: "core",
		project: "Host",
		title: "Redesenhar o núcleo do host",
		host: "MacBook Pro",
		agent: "pi",
		state: "working",
		ageMinutes: 1,
		linesAdded: 1204,
		linesRemoved: 688,
		transcript: [personMessage("1", "Comece pela primeira fatia do desenho.")],
	},
	{
		identifier: "libraries",
		project: "Application",
		title: "Trocar o que o NSH já faz",
		host: "MacBook Pro",
		agent: "pi",
		state: "waiting",
		ageMinutes: 6,
		linesAdded: 88,
		linesRemoved: 341,
		transcript: [personMessage("1", "Veja o que escrevemos e o NSH já tem.")],
	},
	{
		identifier: "guide",
		project: "Documentation",
		title: "Explicar os plugins no site",
		host: "MacBook Pro",
		agent: "pi",
		state: "active",
		ageMinutes: 55,
		linesAdded: 0,
		linesRemoved: 0,
		transcript: [
			personMessage("1", "O que falta na página dos plugins?"),
			agentMessage("2", "Falta dizer como uma pessoa os liga e desliga."),
		],
	},
];

const own = (identifier: string, repository: string, branch: string, changed: ChangedFile[] = []): ChangedFolder => ({
	identifier,
	repository,
	branch,
	isOwn: true,
	files: changed,
	others: [],
});

export const folders: Readonly<Record<string, readonly ChangedFolder[]>> = {
	backup: [own("backup/host", "Host", "T-0234-copy-before-migration", files.backup)],
	looks: [
		own("looks/application", "Application", "T-0208-project-look", files.application),
		{
			identifier: "looks/database",
			repository: "Database",
			branch: "main",
			isOwn: false,
			files: files.database,
			others: [
				{ path: "Task/T-0210.md", status: "modified", added: 9, removed: 2 },
				{ path: "Decision/D-0164.md", status: "added", added: 38, removed: 0 },
				{ path: "log.md", status: "modified", added: 3, removed: 0 },
			],
		},
		own("looks/host", "Host", "T-0208-project-look", files.host),
	],
	core: [own("core/host", "Host", "T-0221-start-slice")],
	libraries: [own("libraries/application", "Application", "T-0211-libraries")],
};

export const places: Readonly<Record<string, ProjectPlaces>> = {
	Jade: {
		sessionsInFolder: 1,
		command: "worktree_create",
		worktrees: [],
		repositories: ["Host", "Plugins", "Application", "Documentation", "Database", "Nix", "Actions"],
	},
	Host: {
		branch: "main",
		sessionsInFolder: 2,
		command: "git twig",
		worktrees: [
			{ identifier: "backup", name: "T-0234-copy-before-migration", session: "Copiar o banco antes de migrar" },
			{ identifier: "core", name: "T-0221-start-slice", session: "Redesenhar o núcleo do host" },
			{ identifier: "order", name: "T-0220-proven-order" },
		],
		repositories: [],
	},
	Application: { branch: "main", sessionsInFolder: 0, command: "git twig", worktrees: [], repositories: [] },
	Documentation: { branch: "main", sessionsInFolder: 1, command: "git worktree", worktrees: [], repositories: [] },
};
