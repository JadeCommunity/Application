import type { SampleData, SampleSession } from "../../src/sessions/samples";
import type { ChangedContent, ChangedFile, ChangedRepository, ChangesAnswer } from "./types";
import type { Project } from "jade-client";

import { agentMessage, personMessage } from "../../src/sessions/messages";
import answers from "./answers.json";

// What the plugin of git said about real folders (T-0243). The sessions and what they say are made up.

const HOME = "/Users/person/Developer/Jade";

const { files, own, several } = answers as {
	files: Record<string, ChangedContent>;
	own: ChangesAnswer;
	several: ChangesAnswer;
};

const project = (
	identifier: string,
	name: string,
	icon: string,
	color: string,
	folder = `${HOME}/${name}`,
): Project => ({
	identifier,
	name,
	folder,
	folderExists: true,
	worktrees: { newWorktree: false },
	icon,
	color,
});

export const projects: Project[] = [
	project("jade", "Jade", "gem", "green", HOME),
	project("host", "Host", "server", "orange"),
	project("plugins", "Plugins", "puzzle", "violet"),
	project("documentation", "Documentation", "book-open", "teal"),
];

const session = (
	identifier: string,
	name: string,
	title: string,
	more: Partial<SampleSession> & Pick<SampleSession, "transcript">,
): SampleSession => ({
	identifier,
	project: name,
	projectIdentifier: name.toLowerCase(),
	title,
	host: "MacBook Pro",
	agent: "pi",
	state: "active",
	ageMinutes: 3,
	usage: { usedTokens: 96_400, contextWindow: 200_000, cost: { amount: 2.18, currency: "USD" } },
	...more,
});

export const sessions: SampleSession[] = [
	session("own", "Plugins", "Escrever o plugin de git", {
		marks: own.marks,
		transcript: [
			personMessage("1", "O plugin diz o que mudou em cada repositório em que a sessão trabalha."),
			agentMessage(
				"2",
				"O plugin olha cada pasta com `git diff` e conta as linhas. Os testes usam repositórios de verdade em uma pasta temporária.\n\nAinda falta dizer o que acontece com um arquivo binário.",
			),
		],
	}),
	session("several", "Jade", "Mostrar as mudanças de cada sessão", {
		ageMinutes: 12,
		marks: several.marks,
		transcript: [
			personMessage("1", "O host manda as mudanças, e o aplicativo desenha."),
			agentMessage("2", "O host e o aplicativo estão prontos, cada um em um worktree. Atualizei também as tarefas."),
		],
	}),
	session("works", "Host", "Redesenhar o núcleo do host", {
		state: "working",
		ageMinutes: 1,
		marks: { linesAdded: 1204, linesRemoved: 688, branch: "T-0221-start-slice", worktrees: 1 },
		transcript: [personMessage("1", "Comece pela primeira fatia do desenho.")],
	}),
	session("nothing", "Documentation", "Explicar os plugins no site", {
		ageMinutes: 55,
		marks: { linesAdded: 0, linesRemoved: 0, branch: "main" },
		transcript: [
			personMessage("1", "O que falta na página dos plugins?"),
			agentMessage("2", "Falta dizer como ligar um."),
		],
	}),
	{
		...session("without", "Jade", "Resumir um artigo", {
			ageMinutes: 80,
			transcript: [personMessage("1", "Resuma isto.")],
		}),
		project: undefined,
		projectIdentifier: undefined,
	},
];

const NO_FILES = { files: [], count: 0, linesAdded: 0, linesRemoved: 0 };

const file = (path: string, more: Partial<ChangedFile> = {}): ChangedFile => ({
	path,
	change: "modified",
	linesAdded: 1,
	linesRemoved: 1,
	...more,
});

/** A folder with a file for each thing that can come in the place of its lines. */
export const odd: ChangedRepository = {
	folder: `${HOME}/Host`,
	name: "Host",
	branch: "main",
	comparedWith: "origin/main",
	edited: {
		files: [
			file("LICENSE.md", { change: "renamed", oldPath: "LICENSE", linesAdded: 0, linesRemoved: 0 }),
			file("assets/icon.png", { change: "added", binary: true, linesAdded: 0, linesRemoved: 0 }),
			file("data/large.json", { linesAdded: 90_000, linesRemoved: 12 }),
			file("src/gone.rs"),
			file("src/long.rs", { linesAdded: 10_000, linesRemoved: 0 }),
		],
		count: 5,
		linesAdded: 100_002,
		linesRemoved: 14,
	},
	others: NO_FILES,
};

/** The patch of a new file with so many lines. */
export function longPatch(lines: number, path = "src/long.rs"): string {
	const added = Array.from(
		{ length: lines },
		(_, index) => `+	let value_${index} = compute(${index}, "${index}"); // Line ${index}.`,
	);

	return `diff --git a/${path} b/${path}\nnew file mode 100644\n--- /dev/null\n+++ b/${path}\n@@ -0,0 +1,${lines} @@\n${added.join("\n")}\n`;
}

export const data: Partial<SampleData> = {
	projects,
	changes: {
		told: {
			own: {
				mainBranch: { repositories: own.repositories },
				uncommitted: { repositories: own.repositories.map((repository) => ({ ...repository, edited: NO_FILES })) },
			},
			works: { mainBranch: { repositories: [odd] } },
			several: { mainBranch: { repositories: several.repositories } },
			nothing: {
				mainBranch: {
					repositories: [{ ...odd, name: "Documentation", edited: NO_FILES }],
				},
			},
		},
		files: {
			...files,
			"LICENSE.md": {
				type: "patch",
				patch: "diff --git a/LICENSE b/LICENSE.md\nsimilarity index 100%\nrename from LICENSE\nrename to LICENSE.md\n",
			},
			"assets/icon.png": { type: "binary" },
			"data/large.json": { type: "tooLarge" },
			"src/long.rs": { type: "patch", patch: longPatch(10_000) },
		},
	},
};
