import type { SampleData, SampleSession } from "../../src/sessions/samples";
import type { SessionSource } from "../../src/sessions/source";
import type { Part, Report } from "./cast";
import type { Agent, TranscriptEntry } from "jade-client";

import { untracked } from "nsh";
import { t } from "nsh/i18n";

import { briefMessage, reportMessage } from "../../src/components/family/report-line";
import { createMailbox } from "../../src/mailbox";
import { agents as sampleAgents } from "../../src/sessions/fixtures";
import { formatCost } from "../../src/sessions/format";
import { agentMessage, personMessage } from "../../src/sessions/messages";
import { createSamples } from "../../src/sessions/samples";
import { finishedReports, formatWork, parts } from "./cast";
import { createClock } from "./clock";
import { createCrew, SUPERVISOR } from "./crew";

/** The states of the picker. */
export const STATES = [
	{ name: "growing", title: "Nascendo" },
	{ name: "ten", title: "Dez sessões" },
	{ name: "two", title: "Duas sessões" },
	{ name: "ending", title: "Quase tudo pronto" },
] as const;

export type StateName = (typeof STATES)[number]["name"];

/** How long a permission waits before it is answered on another device, so that the state goes on by itself. */
const ANSWERED_ELSEWHERE = 16_000;

/** How long the end of the state stays before it begins again. */
const PAUSE = 9000;

const HOST = "MacBook Pro";
const project = "Jade";
const base = { host: HOST, project, linesAdded: 0, linesRemoved: 0 };
const window = { usedTokens: 96_000, contextWindow: 200_000 };
const dollars = (amount: number) => ({ amount, currency: "USD" });

const briefOf = ({ identifier }: Pick<Part, "identifier">) =>
	`Read /tmp/jade-tasks/round6/rules.md and carry out your brief: /tmp/jade-tasks/round6/${identifier}.md. The workspace is ~/Developer/Jade.`;

const brief = (identifier: string): TranscriptEntry => ({
	type: "message",
	identifier: briefMessage(identifier),
	role: "user",
	content: [{ type: "text", text: briefOf({ identifier }) }],
});

const step = (
	identifier: string,
	title: string,
	category: "read" | "edit" | "execute" | "other",
	output?: string,
): TranscriptEntry => ({
	type: "toolCall",
	identifier,
	title,
	category,
	status: "completed",
	content: output === undefined ? [] : [{ type: "text", text: output }],
	locations: [],
});

/** A session of round 6 that works already, after its first steps. */
const atWork = (part: Part): SampleSession => ({
	...base,
	identifier: part.identifier,
	started: { by: SUPERVISOR, doing: part.acts[0].title, cost: part.cost },
	title: part.title,
	agent: part.agent,
	state: "working",
	ageMinutes: part.minutes,
	linesAdded: part.lines[0],
	linesRemoved: part.lines[1],
	usage: { ...window, cost: dollars(part.cost) },
	transcript: [
		brief(part.identifier),
		...part.acts.map(({ title, category }, place) =>
			step(`${part.identifier}-${place}`, title, category as "read" | "edit" | "execute"),
		),
	],
});

const taskOf = ({ title }: Report) => title.split(" ", 1)[0];

/** A session of round 6 that ended before. */
const atRest = (report: Report, place: number): SampleSession => ({
	...base,
	identifier: `ended-${place}`,
	started: { by: SUPERVISOR, doing: "", cost: report.cost },
	title: report.title,
	agent: "pi",
	state: "active",
	ageMinutes: 38 + place * 47,
	usage: { ...window, cost: dollars(report.cost) },
	transcript: [
		brief(taskOf(report)),
		step("read", `Read /tmp/jade-tasks/round6/${taskOf(report)}.md`, "read"),
		agentMessage("report", report.report),
	],
});

const reportEntry = (session: string, title: string, minutes: number, cost: number, text: string): TranscriptEntry => {
	const line = t("family.reported", {
		title,
		duration: formatWork(minutes),
		cost: formatCost(dollars(cost)),
	});

	return {
		type: "message",
		identifier: reportMessage(session, 0),
		role: "user",
		content: [{ type: "text", text: `${line} \n\n${text}` }],
	};
};

const supervisor = (title: string, transcript: TranscriptEntry[], cost: number, ageMinutes = 4): SampleSession => ({
	...base,
	identifier: SUPERVISOR,
	title,
	agent: "pi",
	state: "active",
	ageMinutes,
	usage: { usedTokens: 412_000, contextWindow: 1_000_000, cost: dollars(cost) },
	transcript,
});

/** What else the person has open. The first one is a real session of theirs. */
const others: SampleSession[] = [
	{
		...base,
		identifier: "themes",
		project: "Plugins",
		title: "Temas que todo editor tem",
		agent: "pi",
		state: "active",
		ageMinutes: 34,
		linesAdded: 1912,
		linesRemoved: 44,
		usage: { usedTokens: 61_000, contextWindow: 200_000, cost: dollars(3.83) },
		transcript: [
			personMessage(
				"1",
				"No plugin de temas, consegue adicionar uns temas conhecidos que geralmente todo programa tem? Catppuccin (variantes), Gruvbox, GitHub, Ayu, Rosé Pine, etc...",
			),
			step("palette", "Read plugins/jade-themes/themes/jade-dark.json", "read"),
			step("contrast", "bun test plugins/jade-themes", "execute"),
			agentMessage(
				"2",
				"O plugin tem agora **30 temas de 13 famílias**, com todas as variantes. Uma cor muda só onde o contraste falha: ela troca por outra da mesma paleta, ou fica mais clara ou mais escura.",
			),
		],
	},
	{
		...base,
		identifier: "threat-model",
		project: "Documentation",
		title: "Modelo de ameaças",
		agent: "claudeCode",
		state: "active",
		ageMinutes: 1440,
		linesAdded: 24,
		linesRemoved: 9,
		usage: { usedTokens: 9800, contextWindow: 200_000, cost: dollars(0.31) },
		transcript: [
			personMessage("1", "Coloca os repositórios novos no modelo de ameaças."),
			agentMessage("2", "Pronto. Ele fala de Host e de Plugins agora."),
		],
	},
	{
		...base,
		identifier: "composer",
		project: "Application",
		title: "Cinco formas do campo de mensagem",
		agent: "pi",
		state: "settled",
		ageMinutes: 2880,
		transcript: [
			personMessage("1", "Quero ver cinco formas do campo antes de escolher."),
			agentMessage("2", "As cinco estão na janela. Você escolheu a Rodapé."),
		],
	},
];

const efforts = ["Low", "Medium", "High", "Max"].map((name) => ({ value: name.toLowerCase(), name }));

/** The agents of round 6, which all ran on one model. */
const agents: Agent[] = sampleAgents.slice(0, 2).map((agent) => ({
	...agent,
	models: [
		{
			value: "opus",
			name: "Opus 5.6",
			efforts,
			defaultEffort: "high",
			images: { mediaTypes: ["image/png", "image/jpeg"] },
		},
	],
}));

const ROUND = "Rodada 6 do Jade";
const starts = (started: readonly Part[]) =>
	started.map((part) => step(`start-${part.identifier}`, `Start ${part.title}`, "other", briefOf(part)));

const TEN = [
	parts.permission,
	parts.images,
	parts.ring,
	parts.queue,
	parts.application,
	parts.host,
	parts.speed,
	parts.plugins,
	parts.signature,
	parts.design,
];

const TWO = [parts.review, parts.documentation];

/** What each state starts with. The first one begins with the message of the person alone. */
function sessionsOf(state: StateName): SampleSession[] {
	switch (state) {
		case "growing":
			return [supervisor("Quatro partes da rodada 6", [], 0, 0), ...others];
		case "ten": {
			const [last] = finishedReports;

			return [
				supervisor(
					ROUND,
					[
						personMessage("1", "Continua com a rodada 6. Me avisa só do que eu preciso decidir."),
						step("rules", "Read /tmp/jade-tasks/round6/rules.md", "read"),
						...starts(TEN),
						agentMessage(
							"2",
							"As dez sessões têm os seus briefs, cada uma com um worktree próprio. Eu reviso o que elas relatam e faço o merge do que passa nas verificações.",
						),
						reportEntry("ended-0", last.title, last.minutes, last.cost, last.report),
						step("diff", "gh pr diff 113", "execute"),
						step(
							"write",
							"Message to T-0195: pull request 75 is merged, so take main before you go on",
							"other",
							"Sent.",
						),
						agentMessage(
							"3",
							"**T-0021 está em main.** Uma mensagem que você manda enquanto um agente trabalha espera agora o fim do turno.\n\nContinuo quando a próxima relatar.",
						),
					],
					141.83,
				),
				...TEN.map(atWork),
				...finishedReports.map(atRest),
				...others,
			];
		}
		case "two":
			return [
				supervisor(
					"Notificações: revisão e documentação",
					[
						personMessage(
							"1",
							"Revisa o pull request 80 e, ao mesmo tempo, escreve a página das notificações na documentação.",
						),
						...starts(TWO),
						agentMessage("2", "Comecei as duas. Junto o resultado quando elas terminarem."),
					],
					1.48,
				),
				...TWO.map(atWork),
				...others,
			];
		case "ending": {
			const ended = finishedReports.slice(0, 30);
			const [first, second] = ended;

			return [
				supervisor(
					ROUND,
					[
						personMessage("1", "Como está a rodada?"),
						agentMessage("2", "Trinta e uma sessões começaram, e três trabalham ainda."),
						reportEntry("ended-1", second.title, second.minutes, second.cost, second.report),
						reportEntry("ended-0", first.title, first.minutes, first.cost, first.report),
						step("merge", "gh pr merge 113 --rebase", "execute"),
						agentMessage(
							"3",
							"**T-0021 e T-0030 estão em main.** Falta só o T-0195, que muda a fila no campo.\n\nContinuo quando a última relatar.",
						),
					],
					127.4,
				),
				atWork(parts.queue),
				...ended.map(atRest),
				...others,
			];
		}
	}
}

/** A state of the picker while it shows: its sessions, which live on their own, and the clock that they live by. */
export function createStage(state: StateName, limit: () => number, onRestart: () => void) {
	const clock = createClock();
	const data: Partial<SampleData> = {
		agents,
		projects: ["Jade", "Application", "Host", "Plugins", "Documentation"].map((name) => ({
			identifier: name,
			name,
			folder: name === "Jade" ? "/Users/carlos/Developer/Jade" : `/Users/carlos/Developer/Jade/${name}`,
			folderExists: true,
		})),
	};

	const samples = createSamples(sessionsOf(state), data);
	const links = createMailbox<string>();

	/** The session that the person looks at. The state does not begin again while that is another one. */
	let opened = SUPERVISOR;

	const restart = () => {
		if (opened !== SUPERVISOR) return void clock.after(PAUSE, restart);

		onRestart();
	};

	const crew = createCrew({
		samples,
		clock,
		limit,
		onDone: () => {
			if (state === "growing") clock.after(PAUSE, restart);
		},
	});

	const cast = (all: readonly Part[]) => {
		for (const part of all) crew.cast.set(part.identifier, part);
	};

	const begin = {
		growing: () => {
			const [first, second, third, fourth] = [parts.permission, parts.ring, parts.queue, parts.host];
			const session = SUPERVISOR;

			// Only a prompt starts a turn, and it is the first one of the session.
			void samples
				.sendPrompt(
					session,
					"Começa as quatro partes que faltam da rodada 6: a permissão, o anel, a fila e o Host. Me avisa só do que eu preciso decidir.",
					[],
				)
				.then(() => samples.changeSession(session, (held) => ({ ...held, title: "Quatro partes da rodada 6" })));

			clock.after(900, () =>
				crew.beginStep(session, { title: "Read /tmp/jade-tasks/round6/rules.md", category: "read" }),
			);
			clock.after(2000, () => crew.endSteps(session, "completed"));

			const plans = [
				{ at: 2400, part: first, steps: 4 },
				{ at: 3900, part: second, steps: 3 },
				{ at: 5400, part: third, steps: 5 },
				{ at: 6900, part: fourth, steps: 5 },
			];

			for (const { at, part, steps } of plans)
				clock.after(at, () => {
					// The person stopped the supervisor, or wrote to it, before it came to this one.
					if (samples.all().find(({ identifier }) => identifier === session)?.state === "working")
						crew.start(part, briefOf(part), steps);
				});

			clock.after(8200, () => {
				if (samples.all().find(({ identifier }) => identifier === session)?.state !== "working") return;

				crew.write(
					session,
					"Quatro sessões começaram, cada uma com um worktree próprio. Continuo quando a primeira relatar.",
					crew.endSupervisorTurn,
				);
			});
		},
		ten: () => {
			cast(TEN);

			for (const { identifier, ask } of TEN as readonly Part[]) {
				const goOn = ask ? () => crew.ask(identifier, ask) : () => crew.workOn(identifier);

				goOn();
			}
		},
		two: () => {
			cast(TWO);

			for (const { identifier } of TWO) crew.workOn(identifier);
		},
		ending: () => {
			cast([parts.queue]);
			crew.workOn(parts.queue.identifier);
		},
	};

	untracked(begin[state]);

	const source: SessionSource = {
		...crew.source,
		open: (identifier) => {
			opened = identifier;
			samples.open(identifier);
		},
	};

	if (state === "growing") {
		// Nobody has to answer for the state to go on. Another device does it, as a phone will.
		const answer = () => {
			const asks = samples
				.all()
				.some(({ identifier, state: held }) => identifier === parts.permission.identifier && held === "waiting");

			if (asks) return void clock.after(ANSWERED_ELSEWHERE, () => answerIfWaiting());

			clock.after(500, answer);
		};

		const answerIfWaiting = () => {
			const session = samples.all().find(({ identifier }) => identifier === parts.permission.identifier);

			if (session?.state === "waiting") crew.answerElsewhere(session.identifier, "iPhone");
		};

		answer();
	}

	links.send(`jade://session/${SUPERVISOR}`);

	return { state, source, clock, listenToLinks: links.listen };
}

export type Stage = ReturnType<typeof createStage>;
