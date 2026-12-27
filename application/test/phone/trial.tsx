import type { SampleSession } from "../../src/sessions/samples";
import type { ContentBlock, ImageContent, RequestOutcome, ToolCall, TranscriptEntry } from "jade-client";

// oxlint-disable-next-line unicorn/prefer-node-protocol -- NSH has this module only under the name without `node:`.
import { mkdir, writeFile } from "fs/promises";

import { Clipboard } from "nsh";
import { Share } from "nsh-extra";

import { newProjects, requests, sessions } from "../../src/sessions/fixtures";
import { agentMessage, personMessage } from "../../src/sessions/messages";
import { pictures } from "../../src/sessions/pictures";
import { createSamples } from "../../src/sessions/samples";
import { textOf } from "../../src/sessions/transcript";
import { openWindow } from "../../src/window";
import * as changed from "../changes/samples";
import { pictureBytes } from "./picture-bytes";

// The application on a real phone without a host, for the first part of T-0105: every kind of thing that a session shows,
// one with 300 entries and one whose agent never stops.

const FOLDER = "/Users/person/Developer/Application";
const ENTRIES = 300;

/** About as fast as a model writes. */
const PIECE_MILLISECONDS = 30;

const base = {
	host: "MacBook Pro",
	project: "Jade",
	agent: "pi",
	state: "active",
	ageMinutes: 3,
	linesAdded: 0,
	linesRemoved: 0,
} as const;

const session = (identifier: string, title: string, changes: Partial<SampleSession> = {}): SampleSession => ({
	...base,
	identifier,
	title,
	transcript: [personMessage("1", "Go on with this."), agentMessage("2", "I started the others, and wait for them.")],
	...changes,
});

const call = (identifier: string, title: string, changes: Partial<ToolCall> = {}): TranscriptEntry => ({
	type: "toolCall",
	identifier,
	title,
	category: "read",
	status: "completed",
	content: [{ type: "text", text: `The output of ${title}` }],
	locations: [],
	...changes,
});

const thought = (identifier: string, text: string): TranscriptEntry => {
	const content: ContentBlock[] = [{ type: "thinking", text }];

	return { type: "message", identifier, role: "assistant", content };
};

const FILE = Array.from({ length: 12 }, (_, index) => `${index + 1}: const value = read();`).join("\n");

/** A transcript with answers, tool calls and changes, as agents write them. */
const fill = (count: number): TranscriptEntry[] =>
	Array.from({ length: Math.ceil(count / 10) }, (_, turn): TranscriptEntry[] => [
		personMessage(`p${turn}`, `Question number ${turn + 1}, about the way that the list keeps its place.`),
		thought(`t${turn}`, "I look at the files first, and then at who calls them."),
		...["one", "two", "three", "four", "five"].map((name) => call(`${name}${turn}`, `Read ${FOLDER}/src/${name}.ts`)),
		call(`edit${turn}`, `Edit ${FOLDER}/src/one.ts`, { category: "edit" }),
		{
			type: "diff",
			identifier: `change${turn}`,
			toolCall: `edit${turn}`,
			path: `${FOLDER}/src/one.ts`,
			oldText: FILE,
			newText: FILE.replace("4: const value = read();", "4: const value = readOnce();"),
		},
		agentMessage(
			`a${turn}`,
			`Answer number ${turn + 1}. The list **keeps** its place:\n\n- It measures the rows.\n- It moves by \`offset\`.\n\n| Part | Lines |\n| --- | --- |\n| list | 412 |\n| room | 96 |\n\n\`\`\`ts\nlist.scrollTo({ y: ${turn}, animated: false });\n\`\`\``,
		),
	]).flat();

const image = ({ file, width, height }: (typeof pictures)[keyof typeof pictures]): ImageContent => ({
	image: file,
	mediaType: "image/png",
	length: 0,
	width,
	height,
});

/** The sessions of a round, as a supervisor starts them. */
const round = [
	["permission", "T-0186 A permission shows what it approves", "waiting", 6],
	["ring", "T-0182 Ring as a button, and the line of the sidebar", "working", 8],
	["queue", "T-0195 The queue in the composer", "working", 12],
	["notifications", "T-0030 Notifications", "active", 60],
	["host-queue", "T-0021 The queue in the host", "active", 38],
] as const;

const samples = createSamples(
	[
		...changed.sessions.filter(({ identifier }) => identifier === "own" || identifier === "several"),
		session("endless", "An agent that never stops", {
			project: "Application",
			agent: "claudeCode",
			state: "working",
			ageMinutes: 1,
			usage: { usedTokens: 161_000, contextWindow: 200_000, cost: { amount: 4.12, currency: "USD" } },
			transcript: [...fill(ENTRIES), personMessage("endless", "Explain all of it, and do not stop.")],
		}),
		session("long", "A transcript of 300 entries", { project: "Host", transcript: fill(ENTRIES) }),
		session("round", "Round 6 of Jade", {
			state: "working",
			usage: {
				usedTokens: 412_000,
				contextWindow: 1_000_000,
				cost: { amount: 141.83, currency: "USD" },
				parts: (
					[
						["systemPrompt", 6200],
						["systemTools", 21_400],
						["mcpTools", 38_000],
						["projectInstructions", 9100],
						["skills", 4300],
						["messages", 214_000],
						["toolUses", 119_000],
					] as const
				).map(([kind, tokens]) => ({ kind, name: kind, tokens, estimated: true })),
			},
			transcript: [
				personMessage("1", "Go on with the round."),
				agentMessage("2", "I started five sessions."),
				call("script", "Run a script", { category: "runTools", status: "running", content: [] }),
				call("script/1", "Read list.ts", { parent: "script" }),
				call("script/2", "bun test list", { parent: "script", category: "execute", status: "running", content: [] }),
			],
		}),
		...round.map(([identifier, title, state, ageMinutes]) =>
			session(identifier, title, {
				parent: "round",
				state,
				ageMinutes,
				usage: { cost: { amount: 14.41, currency: "USD" } },
				transcript: [
					personMessage("1", "Do your brief."),
					...(state === "working"
						? [call("runs", "cargo gc clippy --workspace", { category: "execute", status: "running", content: [] })]
						: []),
				],
			}),
		),
		session("pictures", "Compare the pictures", {
			project: "Documentation",
			agent: "claudeCode",
			transcript: [
				personMessage("1", "Why is the list narrower than in the drawing?", [image(pictures.window)]),
				agentMessage("2", "The list has a fixed width of **320 points**."),
				personMessage("3", "These are the numbers of last week.", [
					image(pictures.chart),
					image(pictures.hills),
					image(pictures.strip),
				]),
				agentMessage("4", "The last two days are the highest ones."),
			],
		}),
		// What passes behind the glass of the composer: bright and dark pictures, one after the other.
		session("glass", "Pictures behind the glass", {
			project: "Documentation",
			transcript: Array.from({ length: 6 }, (_, index) =>
				personMessage(`picture-${index}`, "", [image(index % 2 === 0 ? pictures.window : pictures.chart)]),
			),
		}),
		...sessions,
	],
	{
		newProjects,
		changes: changed.data.changes,
		requests: { ...requests, permission: requests.shell.slice(0, 1) },
		pickedImages: ["Screenshot.png", "Chart.png"],
	},
);

const THOUGHT =
	"The list measures its rows late, so the offset can be wrong. I look at who calls it, and then at its tests. The room of the composer changes one frame before the content does, and the end of the transcript goes with it. ";
const ANSWER =
	"The room of the composer changed **one frame** before the content. Both change together now, and `scrollToEnd` has nothing to correct. The tests of the list pass, and so do those of the composer.\n\n";

/** What the agent does in one round: it thinks, runs a tool and writes. */
function createRound(count: number): (() => void)[] {
	const change = (update: (transcript: TranscriptEntry[]) => TranscriptEntry[]) =>
		samples.changeTranscript("endless", update);

	const write = (identifier: string, isThought: boolean) => (piece: string) => () =>
		change((transcript) => {
			const last = transcript.at(-1);
			const said = last?.type === "message" && last.identifier === identifier ? last : undefined;
			const block = said?.content[0];
			const text = (block?.type === "thinking" ? block.text : block ? textOf(block) : "") + piece;
			const entry = isThought ? thought(identifier, text) : agentMessage(identifier, text);

			return said ? [...transcript.slice(0, -1), entry] : [...transcript, entry];
		});

	const tool = `endless-tool-${count}`;
	const setTool = (status: ToolCall["status"]) => () =>
		change((transcript) => [
			...transcript.filter((entry) => entry.type !== "toolCall" || entry.identifier !== tool),
			call(tool, "bun test application/test/sessions/list.test.tsx", { category: "execute", status }),
		]);
	const wait = Array.from({ length: 50 }, () => () => {});

	return [
		...pieces(THOUGHT.repeat(2)).map(write(`endless-thought-${count}`, true)),
		setTool("running"),
		...wait,
		setTool("completed"),
		...pieces(ANSWER.repeat(5)).map(write(`endless-answer-${count}`, false)),
	];
}

/** The parts of a text as a model sends them. */
function pieces(text: string): string[] {
	return text.match(/\S+\s*/g) ?? [];
}

let rounds = 0;
let steps: (() => void)[] = [];

setInterval(() => {
	// Stop ends the turn, and the agent with it.
	if (samples.all().find(({ identifier }) => identifier === "endless")?.state !== "working") return;

	if (steps.length === 0) {
		rounds += 1;
		steps = createRound(rounds);
	}

	steps.shift()?.();
}, PIECE_MILLISECONDS);

const bytesOf = (file: string) =>
	Object.entries(pictures).flatMap(([name, picture]) =>
		file.startsWith(picture.file) ? (pictureBytes[name] ?? []) : [],
	)[0];

/** The samples have no files, and the system shares and copies only those. */
const files = {
	copyImage: async (file: string): Promise<RequestOutcome> => {
		await Clipboard.writeImage(`data:image/png;base64,${bytesOf(file) ?? ""}`);

		return { kind: "done" };
	},
	saveImage: async (file: string, name: string): Promise<RequestOutcome> => {
		const folder = `${process.cacheDir}/session-images`;
		const path = `${folder}/${name}.png`;

		try {
			await mkdir(folder, { recursive: true });
			await writeFile(path, Buffer.from(bytesOf(file) ?? "", "base64"));
			await Share.show({ title: name, files: [path] });
		} catch (error) {
			return { kind: "failed", failure: { reason: "other", message: String(error) } };
		}

		return { kind: "done" };
	},
};

await openWindow({ ...samples, ...files });
