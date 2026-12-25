import type { Ask, ToolCallCategory } from "jade-client";

import reports from "./reports.json";

/** Something that an agent does, as the title of its step. */
export type Act = { title: string; category: ToolCallCategory };

/** A session that the supervisor starts, with what it does. */
export type Part = {
	identifier: string;
	title: string;
	agent: "pi" | "claudeCode";

	/** What it does again and again while it works. */
	acts: readonly Act[];

	/** What it asks the person, and the step that waits for the answer to a permission. */
	ask?: Ask;

	/** What it reports, and what the supervisor says about it to the person. */
	report: string;
	reply: string;

	minutes: number;
	cost: number;
	lines: readonly [added: number, removed: number];
};

/** What a session of round 6 reported, how long it took and what it cost, from the files of Pi. The end is cut. */
export type Report = (typeof reports)[number];

const reportOf = (task: string) => reports.find(({ title }) => title.startsWith(task))?.report ?? "";

const read = (path: string): Act => ({ title: `Read ${path}`, category: "read" });
const change = (path: string): Act => ({ title: `Edit ${path}`, category: "edit" });
const run = (command: string): Act => ({ title: command, category: "execute" });

const push: Ask = {
	kind: "permission",
	status: "pending",
	identifier: "push",
	title: "Run git push --force-with-lease origin T-0186-permission-content",
	toolCall: "T-0186/ask",
	detail: "Push the branch again after the rebase",
	options: [
		{ identifier: "allow", name: "Allow", kind: "allowOnce" },
		{ identifier: "always", name: "Always allow", kind: "allowAlways" },
		{ identifier: "reject", name: "Reject", kind: "rejectOnce" },
	],
};

const place: Ask = {
	kind: "question",
	status: "pending",
	identifier: "place",
	title: "Onde fica o botão que adiciona imagens?",
	detail: "Os dois lugares foram desenhados, em /tmp/jade-evidence/T-0169/sheet-button.png.",
	input: {
		type: "choice",
		multiple: false,
		takesText: true,
		options: [
			{ identifier: "field", label: "Dentro do campo", description: "Ao lado do botão que envia." },
			{ identifier: "row", label: "Na linha embaixo dele", description: "Com o modelo e o modo." },
		],
	},
};

/** The sessions of round 6 that work in the states, in the order in which they start. */
export const parts = {
	permission: {
		identifier: "T-0186",
		title: "T-0186 A permission shows what it approves",
		agent: "claudeCode",
		acts: [
			read("crates/jade-protocol/src/model/permission.rs"),
			change("crates/jade-protocol/src/model/permission.rs"),
			run("cargo gc test --package jade-protocol"),
			run("git rebase origin/main"),
			run("gh pr checks 110"),
		],
		ask: push,
		report: reportOf("T-0186"),
		reply: "**T-0186 está em main.** Um pedido de permissão mostra agora o que ele aprova.",
		minutes: 6,
		cost: 34.84,
		lines: [1204, 311],
	},
	images: {
		identifier: "T-0169",
		title: "T-0169 Images in the composer and the conversation",
		agent: "claudeCode",
		acts: [
			read("application/src/components/molecules/draft-images/index.tsx"),
			change("application/src/components/organisms/composer/index.tsx"),
			run("nsh test application/test/sessions/images.test.tsx"),
		],
		ask: place,
		report: reportOf("T-0169"),
		reply: "**T-0169 está em main.** Dá para colar, soltar e abrir imagens no campo.",
		minutes: 2,
		cost: 37.19,
		lines: [2310, 148],
	},
	ring: {
		identifier: "T-0182",
		title: "T-0182 Ring as a button, and the line of the sidebar",
		agent: "pi",
		acts: [
			read("application/src/components/molecules/context-ring/index.tsx"),
			change("application/src/components/molecules/context-ring/classes.ts"),
			run("nsh test application/test/sessions/usage.test.tsx"),
			run("verify.ts drive /tmp/jade-evidence/T-0182/ring --everywhere"),
			run("git rebase origin/main"),
		],
		report: reportOf("T-0182"),
		reply: "**T-0182 está em main.** O anel do contexto é um botão, e a linha da barra lateral ficou certa.",
		minutes: 8,
		cost: 37.91,
		lines: [642, 287],
	},
	queue: {
		identifier: "T-0195",
		title: "T-0195 The queue in the composer",
		agent: "pi",
		acts: [
			read("application/src/components/molecules/prompt-queue/height.ts"),
			run("nsh test application/test/sessions/queue.test.tsx"),
			change("application/src/components/molecules/prompt-queue/index.tsx"),
			run("nsh test --target macos application/test/window.test.tsx"),
		],
		report: reportOf("T-0195"),
		reply: "**T-0195 está em main.** Uma mensagem na fila muda no campo em que você escreve.",
		minutes: 12,
		cost: 42.24,
		lines: [1877, 402],
	},
	application: {
		identifier: "T-0175",
		title: "T-0175 Less code in Application",
		agent: "pi",
		acts: [
			read("application/ext/jade-client/src/interface/plain/mod.rs"),
			change("application/src/host/changes.ts"),
			run("bun run check"),
			run("git diff --stat origin/main"),
		],
		report: reportOf("T-0175"),
		reply: "**T-0175 está em main.** Application tem menos código, e nada mudou na tela.",
		minutes: 21,
		cost: 37.19,
		lines: [388, 1206],
	},
	host: {
		identifier: "T-0174",
		title: "T-0174 Less code in Host",
		agent: "pi",
		acts: [
			read("crates/jade-host/src/agent/run.rs"),
			change("crates/jade-host/src/agent/record/mod.rs"),
			run("cargo gc clippy --workspace"),
			run("cargo gc test --package jade-host"),
		],
		report: reportOf("T-0174"),
		reply: "**T-0174 está em main.** Host faz o mesmo com menos código.",
		minutes: 34,
		cost: 18.33,
		lines: [210, 967],
	},
	speed: {
		identifier: "T-0173",
		title: "T-0173 Speed of the application, 5x",
		agent: "pi",
		acts: [
			run("bun application/scripts/measure.ts start --runs 20"),
			read("crates/jade-host/src/session_store/cache.rs"),
			change("crates/jade-host/src/session_store/cache.rs"),
			run("cargo gc test --package jade-host session_store"),
		],
		report: reportOf("T-0173"),
		reply: "**T-0173 está em main.** A meta de 5x vale para o início do host, e não para todo o aplicativo.",
		minutes: 41,
		cost: 44.46,
		lines: [530, 219],
	},
	plugins: {
		identifier: "T-0171",
		title: "T-0171 Effect, tsdown and less code in Plugins",
		agent: "pi",
		acts: [
			read("plugins/pi/src/session/index.ts"),
			change("packages/plugin-sdk/src/server/serve.ts"),
			run("devenv tasks run plugins:build"),
			run("bun test plugins/pi"),
		],
		report: reportOf("T-0171"),
		reply: "**T-0171 está em main.** Os plugins usam Effect e tsdown, com menos código.",
		minutes: 47,
		cost: 11.22,
		lines: [904, 1530],
	},
	signature: {
		identifier: "T-0197",
		title: "T-0197 A signature that stays",
		agent: "pi",
		acts: [
			run("codesign --display --verbose=4 ~/Applications/Jade.app"),
			read("devenv.nix"),
			change("application/scripts/install/index.ts"),
			run("security find-identity -v -p codesigning"),
		],
		report:
			"The install signs Jade with a certificate that stays on this Mac, so macOS keeps the permissions that you gave.\n\n**Not verified:** a grant that lives through an update. The next install shows it.",
		reply: "**T-0197 está em main.** A assinatura fica a mesma, então o macOS não esquece as permissões.",
		minutes: 52,
		cost: 15.47,
		lines: [96, 12],
	},
	design: {
		identifier: "T-0198",
		title: "T-0198 Design of agents that start agents",
		agent: "pi",
		acts: [
			run("verify.ts drive /tmp/jade-evidence/T-0198/pictures --dark"),
			change("application/test/variants/crew.ts"),
			read("application/src/components/organisms/session-list/index.tsx"),
		],
		report: reportOf("T-0198"),
		reply: "**T-0198 terminou.** As três formas estão prontas para você usar e escolher.",
		minutes: 63,
		cost: 24.6,
		lines: [2140, 96],
	},
	review: {
		identifier: "review",
		title: "Review of pull request 80",
		agent: "pi",
		acts: [
			run("gh pr diff 80"),
			read("application/src/notifications/notifier.ts"),
			read("application/src/background.ts"),
			run("nsh test application/test/notifications/notifier.test.tsx"),
		],
		report:
			"Pull request 80 can be merged after one change.\n\n- **The start:** `openWindow` waits for `Application.launchAtLogin`, which takes 40 to 100 ms. Ask only when the person turned that on.\n- The rest does what D-0159 says: four events, one sound, and no word of the agent.",
		reply: "**A revisão terminou.** O pull request 80 pode entrar depois de uma mudança pequena no início da janela.",
		minutes: 3,
		cost: 1.12,
		lines: [0, 0],
	},
	documentation: {
		identifier: "documentation",
		title: "Document the notifications",
		agent: "pi",
		acts: [read("Database/Decision/D-0159.md"), change("docs/application/notifications.md"), run("bun run build")],
		report:
			"The page `docs/application/notifications.md` says what notifies, when nothing does, and how to turn each one off.",
		reply: "**A página está pronta.** Ela diz o que notifica, quando nada notifica e como desligar cada aviso.",
		minutes: 3,
		cost: 0.64,
		lines: [74, 0],
	},
} as const satisfies Record<string, Part>;

/** The last one that the supervisor heard of. */
const LAST = "T-0021";

/** Those of round 6 that ended before, the last one first. */
export const finishedReports: readonly Report[] = reports
	.filter(({ title }) => !Object.values(parts).some(({ identifier }) => title.startsWith(identifier)))
	.toReversed()
	.toSorted((first, second) => Number(second.title.startsWith(LAST)) - Number(first.title.startsWith(LAST)));

/** A time that can be hours, as a line of the host about a report has it. */
export function formatWork(minutes: number): string {
	const rest = `${minutes % 60} min`;

	return minutes < 60 ? rest : `${Math.floor(minutes / 60)} h ${rest}`;
}
