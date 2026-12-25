import type { SampleSessions } from "../../src/sessions/samples";
import type { SessionSource } from "../../src/sessions/source";
import type { Act, Part } from "./cast";
import type { Clock } from "./clock";
import type { Ask, QueuedPrompt, ToolCallStatus, TranscriptEntry } from "jade-client";

import { batch } from "nsh";
import { t } from "nsh/i18n";

import { briefMessage, reporterOf, reportMessage } from "../../src/components/family/report-line";
import { familyOf, liveOf, readFamilies } from "../../src/sessions/family";
import { formatCost } from "../../src/sessions/format";
import { agentMessage } from "../../src/sessions/messages";
import { formatWork } from "./cast";

export const SUPERVISOR = "supervisor";

/** How long an agent works on a step, in turn, in milliseconds. */
const STEP_MILLISECONDS = [2300, 3100, 2700, 3600] as const;

/** How long an agent thinks before its answer, and how fast it writes that. */
const THINKING = 900;
const PIECE_CHARACTERS = 14;
const PIECE_MILLISECONDS = 50;

/** What a step and a turn of the supervisor cost, in dollars. Both are the means of round 6. */
const STEP_COST = 0.17;
const TURN_COST = 0.74;

const WITHOUT_END = Number.POSITIVE_INFINITY;

type CrewOptions = {
	samples: SampleSessions;
	clock: Clock;

	/** How many started sessions work together. */
	limit: () => number;

	/** Everything that the supervisor started has ended, and it said so. */
	onDone?: () => void;
};

/**
 * The agents of the harness. Those that the supervisor started work, ask and report, and each report wakes the supervisor, as
 * options.md of T-0198 says it. The person can answer, stop and write at any moment, and the agents go on from there.
 */
export function createCrew({ samples, clock, limit, onDone }: CrewOptions) {
	const cast = new Map<string, Part>();

	/** What stops the next thing that an agent does. */
	const plans = new Map<string, () => void>();

	/** The starts that the limit of the host holds back. */
	let heldStarts: (() => void)[] = [];

	/** What the supervisor hears with the next report, and which wakes it by itself never. */
	let notes: TranscriptEntry[] = [];

	/** The person ended the turn of the supervisor, so reports wait until they go on with it. */
	let isHeld = false;
	let count = 0;

	const numbered = (name: string) => `${name}/${(count += 1)}`;
	const find = (session: string) => samples.all().find(({ identifier }) => identifier === session);
	const live = () => liveOf(familyOf(readFamilies(samples.all()), SUPERVISOR));

	/** Those that wait for the person do not count for the limit. */
	const workingCount = () => live().filter(({ state }) => state === "working").length;

	const plan = (session: string, milliseconds: number, run: () => void) => {
		plans.get(session)?.();
		plans.set(session, clock.after(milliseconds, run));
	};

	const add = (session: string, ...entries: TranscriptEntry[]) =>
		samples.changeTranscript(session, (transcript) => [...transcript, ...entries]);

	const changeWork = (session: string, change: { doing?: string; isStopped?: boolean; spent?: number }) =>
		samples.changeSession(session, (held) => ({
			...held,
			started: held.started && {
				...held.started,
				doing: change.doing ?? held.started.doing,
				isStopped: change.isStopped ?? held.started.isStopped,
				cost: held.started.cost + (change.spent ?? 0),
			},
		}));

	const spend = (session: string, amount: number) => {
		const { usage } = samples.opened(session);

		samples.setUsage(session, {
			...usage,
			usedTokens: (usage.usedTokens ?? 0) + 4200,
			cost: { amount: (usage.cost?.amount ?? 0) + amount, currency: "USD" },
		});

		changeWork(session, { spent: amount });
	};

	const endSteps = (session: string, status: ToolCallStatus) =>
		samples.changeTranscript(session, (transcript) =>
			transcript.map((entry) =>
				entry.type === "toolCall" && (entry.status === "running" || entry.status === "pending")
					? { ...entry, status }
					: entry,
			),
		);

	const beginStep = (session: string, { title, category }: Act, output?: string) => {
		add(session, {
			type: "toolCall",
			identifier: numbered(session),
			title,
			category,
			status: "running",
			content: output === undefined ? [] : [{ type: "text", text: output }],
			locations: [],
		});

		changeWork(session, { doing: title });
	};

	/** Writes an answer as an agent does, in pieces, and then goes on. */
	const write = (session: string, text: string, next: () => void) => {
		const identifier = numbered("answer");
		let end = 0;

		const writePiece = () => {
			end += PIECE_CHARACTERS;
			samples.changeTranscript(session, (transcript) => [
				...transcript.filter((entry) => entry.type !== "message" || entry.identifier !== identifier),
				agentMessage(identifier, text.slice(0, end)),
			]);

			plan(session, PIECE_MILLISECONDS, end < text.length ? writePiece : next);
		};

		plan(session, THINKING, writePiece);
	};

	/** Works on that many steps, and then goes on. Without an end it works until the person does something. */
	const work = (session: string, steps: number, next: () => void = () => {}) => {
		const part = cast.get(session);

		if (!part) return;

		let done = 0;

		const step = () => {
			beginStep(session, part.acts[(done + part.minutes) % part.acts.length]);
			plan(
				session,
				STEP_MILLISECONDS[(done + part.identifier.length + part.minutes) % STEP_MILLISECONDS.length],
				() => {
					batch(() => {
						endSteps(session, "completed");
						spend(session, STEP_COST);
					});

					done += 1;

					// A message of the person waits, and the turn ends for it.
					if (samples.opened(session).queue.prompts.length > 0) {
						samples.endTurn(session);

						return answerPerson(session, steps - done, next);
					}

					if (done < steps) return step();

					next();
				},
			);
		};

		step();
	};

	/** Answers what the person wrote to a started session, which then goes on with its work. */
	const answerPerson = (session: string, steps: number, next: () => void) => {
		changeWork(session, { isStopped: false });
		write(session, "Entendi. Levo isso em conta e continuo.", () => work(session, Math.max(1, steps), next));
	};

	const queueOf = () => samples.opened(SUPERVISOR).queue;

	/** Starts a turn of the supervisor with reports, and ends it with what that says to the person. */
	const wake = (entries: readonly TranscriptEntry[]) => {
		const heard = [...notes, ...entries];

		notes = [];
		samples.beginTurn(SUPERVISOR, heard);
		beginAnswer(heard.flatMap((entry) => (entry.type === "message" ? (reporterOf(entry.identifier) ?? []) : [])));
	};

	const beginAnswer = (reporters: readonly string[]) => {
		const replies = reporters.flatMap((session) => {
			const part = cast.get(session);

			return part && find(session)?.started?.isStopped !== true ? [part.reply] : [];
		});

		plan(SUPERVISOR, THINKING, () => {
			beginStep(SUPERVISOR, { title: `Read the changes of ${reporters.join(", ")}`, category: "read" });
			plan(SUPERVISOR, 1500, () => {
				endSteps(SUPERVISOR, "completed");
				write(SUPERVISOR, [...replies, closing()].join("\n\n"), endSupervisorTurn);
			});
		});
	};

	/** What the supervisor says at the end about those that are left. */
	const closing = () => {
		const left = live();
		const asking = left.filter(({ state }) => state === "waiting");

		if (left.length === 0) return "Tudo pronto. Nenhuma sessão trabalha mais.";

		if (asking.length === left.length) return "O que falta espera uma resposta sua.";

		return left.length === 1 ? "Continuo quando a última relatar." : "Continuo quando a próxima relatar.";
	};

	const begin = (prompts: readonly QueuedPrompt[], rest: readonly QueuedPrompt[]) =>
		batch(() => {
			samples.setQueue(SUPERVISOR, () => ({ prompts: [...rest] }));

			const entries = prompts.map(({ message, content }): TranscriptEntry => ({
				type: "message",
				identifier: message,
				role: "user",
				content,
			}));

			if (prompts.every(({ message }) => reporterOf(message) !== undefined)) return wake(entries);

			samples.beginTurn(SUPERVISOR, entries);
			answerOwner();
		});

	/** Goes on with what waits: first what the person wrote, one at a time, and then all of the reports together. */
	const goOn = () => {
		const { prompts } = queueOf();
		const own = prompts.find(({ message }) => reporterOf(message) === undefined);

		if (own)
			return begin(
				[own],
				prompts.filter((prompt) => prompt !== own),
			);

		if (prompts.length > 0) begin(prompts, []);
	};

	const endSupervisorTurn = () =>
		batch(() => {
			const { prompts } = queueOf();

			spend(SUPERVISOR, TURN_COST);

			// The samples would start the first prompt alone.
			samples.setQueue(SUPERVISOR, () => ({ prompts: [] }));
			samples.endTurn(SUPERVISOR);
			samples.setQueue(SUPERVISOR, () => ({ prompts }));
			goOn();

			if (live().length > 0 || heldStarts.length > 0 || find(SUPERVISOR)?.state === "working") return;

			settleIfAsked();
			onDone?.();
		});

	const answerOwner = () =>
		write(
			SUPERVISOR,
			live().length === 0
				? "Certo. Nenhuma sessão trabalha agora, então posso começar pelo que você pediu."
				: "Certo. Eu digo isso à sessão certa e aviso quando ela relatar.",
			endSupervisorTurn,
		);

	/** The person settled the supervisor while others worked, so all of them go out of the way once none does. */
	const settleIfAsked = () => {
		if (find(SUPERVISOR)?.settlesAfterTurn === true) settleAll();
	};

	const settleAll = () =>
		batch(() => {
			for (const { identifier, started } of samples.all())
				if (identifier === SUPERVISOR || started?.by === SUPERVISOR)
					samples.changeSession(identifier, (held) => ({ ...held, state: "settled", settlesAfterTurn: false }));
		});

	const lineOf = (session: string) => {
		const { minutes = 0 } = cast.get(session) ?? {};

		return t("family.reported", {
			title: find(session)?.title ?? "",
			duration: formatWork(minutes),
			cost: formatCost({ amount: find(session)?.started?.cost ?? 0, currency: "USD" }),
		});
	};

	/** The turn of a started session ends with its report, which wakes the supervisor or waits for it. */
	const report = (session: string) => {
		const text = cast.get(session)?.report ?? "";

		batch(() => {
			add(session, agentMessage(numbered("report"), text));
			samples.endTurn(session);
		});

		const message = reportMessage(session, (count += 1));
		const content = [{ type: "text" as const, text: `${lineOf(session)} \n\n${text}` }];

		beginHeld();

		if (find(SUPERVISOR)?.state !== "working" && !isHeld && queueOf().paused === undefined)
			return wake([{ type: "message", identifier: message, role: "user", content }]);

		samples.setQueue(SUPERVISOR, ({ prompts, paused }) => ({
			prompts: [...prompts, { message, content }],
			paused: isHeld ? "turnNotFinished" : paused,
		}));
	};

	/** Starts what the limit held back, as far as it lets. */
	const beginHeld = () => {
		while (heldStarts.length > 0 && workingCount() < limit()) heldStarts.shift()?.();
	};

	const ask = (session: string, asked: Ask) => {
		const isCommand = asked.kind === "permission";

		if (isCommand)
			add(session, {
				type: "toolCall",
				identifier: asked.toolCall ?? "",
				title: asked.title.replace(/^Run /, ""),
				category: "execute",
				status: "pending",
				content: [],
				locations: [],
			});

		changeWork(session, { doing: isCommand ? asked.title.replace(/^Run /, "") : asked.title });
		samples.ask(session, asked);
		beginHeld();
	};

	/** The person answered, here or on another device, so the session goes on and reports after two steps. */
	const goOnAfterAnswer = (session: string) => {
		plans.get(session)?.();

		// The samples take the request away first.
		clock.after(0, () => {
			if (find(session)?.state !== "working") return;

			endSteps(session, "completed");
			work(session, 2, () => report(session));
		});
	};

	/** Puts a session of the cast into the list, with its brief. */
	const enter = (part: Part, brief: string) => {
		cast.set(part.identifier, part);
		samples.putSession({
			identifier: part.identifier,
			started: { by: SUPERVISOR, doing: "", cost: 0 },
			project: "Jade",
			title: part.title,
			host: samples.hostName(),
			agent: part.agent,
			state: "working",
			ageMinutes: 0,
			linesAdded: part.lines[0],
			linesRemoved: part.lines[1],
			transcript: [
				{
					type: "message",
					identifier: briefMessage(part.identifier),
					role: "user",
					content: [{ type: "text", text: brief }],
				},
			],
			usage: { usedTokens: 18_000, contextWindow: 200_000, cost: { amount: 0, currency: "USD" } },
		});
	};

	/** The supervisor starts a session, once the limit of the host lets it. */
	const start = (part: Part, brief: string, steps: number) => {
		beginStep(SUPERVISOR, { title: `Start ${part.title}`, category: "other" }, brief);

		const begins = () => {
			samples.changeTranscript(SUPERVISOR, (transcript) =>
				transcript.map((entry) =>
					entry.type === "toolCall" && entry.title === `Start ${part.title}`
						? { ...entry, status: "completed" }
						: entry,
				),
			);

			enter(part, brief);
			work(part.identifier, steps, () => {
				if (!part.ask) return report(part.identifier);

				ask(part.identifier, part.ask);
			});
		};

		if (workingCount() < limit()) return begins();

		heldStarts.push(begins);
	};

	/** The turn of a session ended because the person stopped it. */
	const stopped = (session: string) => {
		plans.get(session)?.();
		endSteps(session, "cancelled");

		if (session === SUPERVISOR) {
			isHeld = live().length > 0;
			heldStarts = [];

			return;
		}

		changeWork(session, { doing: "", isStopped: true });
		notes.push({
			type: "message",
			identifier: reportMessage(session, (count += 1)),
			role: "user",
			content: [
				{
					type: "text",
					text: `${t("family.wasStopped", { title: find(session)?.title ?? "" })}\n\n${t("family.wasStoppedDetail")}`,
				},
			],
		});

		beginHeld();
		settleIfDone();
	};

	const settleIfDone = () => {
		if (live().length === 0 && find(SUPERVISOR)?.state !== "working") settleIfAsked();
	};

	/** What the person does, with what the agents make of it. */
	const source: SessionSource = {
		...samples,
		sendPrompt: async (session, text, images) => {
			const hadTurn = find(session)?.state === "working" || find(session)?.state === "waiting";
			const outcome = await samples.sendPrompt(session, text, images);

			if (outcome.kind === "failed" || hadTurn) return outcome;

			if (session === SUPERVISOR) {
				isHeld = false;
				answerOwner();

				return outcome;
			}

			const answer = cast.has(session)
				? () => answerPerson(session, 2, () => report(session))
				: () => write(session, "Certo, faço isso agora.", () => samples.endTurn(session));

			answer();

			return outcome;
		},
		answerPermission: async (session, request, option) => {
			const outcome = await samples.answerPermission(session, request, option);

			if (outcome.kind === "done") goOnAfterAnswer(session);

			return outcome;
		},
		answerQuestion: async (session, question, answer) => {
			const outcome = await samples.answerQuestion(session, question, answer);

			if (outcome.kind === "done") goOnAfterAnswer(session);

			return outcome;
		},
		cancelTurn: async (session) => {
			const outcome = await samples.cancelTurn(session);

			if (outcome.kind === "done") stopped(session);

			return outcome;
		},
		continueQueue: async (session) => {
			if (session !== SUPERVISOR) return samples.continueQueue(session);

			isHeld = false;
			samples.setQueue(session, ({ prompts }) => ({ prompts }));

			if (find(session)?.state !== "working") goOn();

			return { kind: "done" };
		},
		sendQueuedPrompt: async (session, message) => {
			const outcome = await samples.sendQueuedPrompt(session, message);

			if (outcome.kind === "failed" || session !== SUPERVISOR) return outcome;

			const reporter = reporterOf(message);

			plans.get(session)?.();
			endSteps(session, "cancelled");

			const answer = reporter === undefined ? answerOwner : () => beginAnswer([reporter]);

			answer();

			return outcome;
		},
		settleSession: async (session) => {
			if (session !== SUPERVISOR) return samples.settleSession(session);

			samples.changeSession(session, (held) => ({ ...held, settlesAfterTurn: true }));

			if (find(session)?.state === "active") settleIfDone();

			return { kind: "done" };
		},
	};

	return {
		source,
		cast,
		add,
		beginStep,
		endSteps,
		write,
		plan,
		work,
		report,
		ask,
		start,
		live,
		endSupervisorTurn,

		/** Works on without an end, for a moment that stays. */
		workOn: (session: string) => work(session, WITHOUT_END),

		/** The person answers on another device. */
		answerElsewhere: (session: string, device: string) => {
			samples.answerElsewhere(session, device);
			goOnAfterAnswer(session);
		},
	};
}

export type Crew = ReturnType<typeof createCrew>;
