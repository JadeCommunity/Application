import "@jade/icons/lucide.woff2";

import type { SampleSession } from "../../src/sessions/samples";
import type { SessionSource } from "../../src/sessions/source";
import type { Ask, ImageContent, PromptQueue, QueuedPrompt, RequestFailure } from "jade-client";

import { host, mount, Overlay, signal, Text } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { WINDOW_BUTTONS_OFFSET } from "../../src/components/molecules/panel-header/measures";
import { listenToLinks } from "../../src/links/system";
import { openPreferences } from "../../src/preferences/state";
import { requests } from "../../src/sessions/fixtures";
import { UNOPENED_SESSION } from "../../src/sessions/host-open-session";
import { agentMessage, personContent, personMessage } from "../../src/sessions/messages";
import { copyPicture, pictures } from "../../src/sessions/pictures";
import { createSamples } from "../../src/sessions/samples";
import { DuringPress } from "./during-press";
import { openStorage } from "./storage";

const store = await openStorage();
const [preferences, drafts] = await Promise.all([openPreferences("Default"), store.read()]);

/** A picture as a message names it. The samples show an image from what names it. */
function picture({ file, width, height }: (typeof pictures)[keyof typeof pictures], copy: number): ImageContent {
	return { image: copyPicture(file, copy), mediaType: "image/png", length: 0, width, height };
}

const activity = { host: "MacBook Pro", ageMinutes: 3, linesAdded: 0, linesRemoved: 0 } as const;

/** Longer than the window, except for the sessions that say otherwise, because a prompt mostly goes to its end. */
const before = [
	["What does the host do with a plugin today?", "It loads each plugin once, and gives it a call for each event."],
	["And with a plugin in JavaScript?", "Nothing yet. The program that runs it is what the plan calls the **runner**."],
	[
		"How long does the first call take?",
		"About 300 ms, because the host compiles the program each time that it starts.",
	],
	["Keep that for later.", "I wrote it down in the plan, under what is open."],
	["Which tests are there?", "Those of the driver, which start a scripted agent, and those of the timers."],
].flatMap(([question, answer], index) => [
	personMessage(`question-${index}`, question),
	agentMessage(`answer-${index}`, answer),
]);

const transcript = [
	...before,
	personMessage("1", "Start with the runner, and tell me which parts of the host it needs."),
	agentMessage(
		"2",
		"The runner needs the **plugin host** and the **timers**. I am moving both into a crate of their own, and the tests follow.",
	),
];

const session = (identifier: string, title: string, project: string, state: SampleSession["state"]): SampleSession => ({
	...activity,
	identifier,
	title,
	project,
	state,
	agent: "claudeCode",
	transcript,
	turn: state === "working" ? undefined : { stopReason: "cancelled" },
});

const prompt = (message: string, text: string, images: readonly ImageContent[] = []): QueuedPrompt => ({
	message,
	content: personContent(text, images),
});

const LONG =
	"Then look at the errors of the runner. Each one should say what the plugin did, where in its code, and what its author can do about it, as those of the driver do since last week.";

const three = [
	prompt("first", "Run the tests of the host too."),
	prompt("second", LONG, [picture(pictures.window, 1), picture(pictures.chart, 2)]),
	prompt("third", "", [
		picture(pictures.hills, 3),
		picture(pictures.strip, 4),
		picture(pictures.mark, 5),
		picture(pictures.window, 6),
	]),
];

const many = Array.from({ length: 20 }, (_, index) =>
	prompt(
		`many-${index + 1}`,
		index % 4 === 2 ? `${index + 1}. ${LONG}` : `${index + 1}. Check the step before this one.`,
	),
);

const queues = {
	one: { prompts: [prompt("only", "Run the tests of the host too.")] },
	three: { prompts: three },
	many: { prompts: many },
	asks: { prompts: three },
	cancelled: { prompts: three, paused: "turnNotFinished" },
	stopped: { prompts: three.slice(0, 1), paused: "hostStopped" },
	blind: { prompts: three.slice(1), paused: "imagesNotTaken" },
	unreadable: { prompts: three.slice(0, 2), paused: "notReadable" },
	newer: { prompts: three.slice(0, 2), paused: "addedLater" as PromptQueue["paused"] },
} satisfies Record<string, PromptQueue>;

const samples = createSamples(
	[
		session("one", "One message", "Application", "working"),
		session("three", "Three messages", "Host", "working"),
		session("many", "Twenty messages", "Plugins", "working"),
		session("asks", "A request over the queue", "Application", "waiting"),
		session("none", "No message", "Host", "working"),
		session("cancelled", "Stopped by the person", "Documentation", "active"),
		session("stopped", "After a restart of the host", "Host", "active"),
		session("blind", "A model without images", "Plugins", "active"),
		session("unreadable", "A damaged database", "Host", "active"),
		session("newer", "A reason of a newer host", "Host", "active"),
	],
	{
		queues,
		drafts: store,
		requests: { asks: requests.shell.slice(0, 1) },
		pickedImages: ["Chart.png"],
		starts: { blind: { agent: "claude-code", model: { model: "haiku" } } },
	},
);

const calls = signal<string[]>([]);

const call = (text: string) => calls.update((current) => [...current, text]);

/** The host has not brought the open session yet, as after each start and each time that another one was open. */
const isKeptBack = signal(false);

/** The host does not have the images that a message names. */
const isLosing = signal(false);

/** The images that were read, whose files stay on this device. */
const heldImages = new Set<string>();

/** Whether a message of a session has an image. A host forgets those of a prompt that the person removed. */
function namesImage(identifier: string, image: string): boolean {
	const { transcript: entries, queue } = samples.opened(identifier);
	const messages = entries.flatMap((entry) => (entry.type === "message" ? [entry] : []));

	return [...messages, ...queue.prompts].some(({ content }) =>
		content.some((block) => block.type === "image" && block.image === image),
	);
}

/** The samples, with what the window asks of the queues for the test to read. */
const source: SessionSource = {
	...samples,
	opened: (identifier) => (isKeptBack() ? UNOPENED_SESSION : samples.opened(identifier)),
	readImage: async (identifier, image) => {
		if (heldImages.has(image)) return { kind: "done", file: image };

		if (isLosing() || !namesImage(identifier, image)) return { kind: "failed", failure: { reason: "imageNotFound" } };

		const read = await samples.readImage(identifier, image);

		if (read.kind === "done") heldImages.add(image);

		return read;
	},
	sendPrompt: (identifier, text, images) => {
		call(`send ${text}`);

		return samples.sendPrompt(identifier, text, images);
	},
	editQueuedPrompt: (identifier, message, text, images) => {
		call(`change ${message} to ${text} with ${images.length}`);

		return samples.editQueuedPrompt(identifier, message, text, images);
	},
	removeQueuedPrompt: (identifier, message) => {
		call(`remove ${message}`);

		return samples.removeQueuedPrompt(identifier, message);
	},
	moveQueuedPrompt: (identifier, message, before) => {
		call(`move ${message} before ${before ?? "nothing"}`);

		return samples.moveQueuedPrompt(identifier, message, before);
	},
	sendQueuedPrompt: (identifier, message) => {
		call(`send ${message} now`);

		return samples.sendQueuedPrompt(identifier, message);
	},
	continueQueue: (identifier) => {
		call("continue");

		return samples.continueQueue(identifier);
	},
	cancelTurn: (identifier) => {
		call("stop");

		return samples.cancelTurn(identifier);
	},
};

// The test plays the agent, the host and another client.
const events = {
	endTurn: (identifier: string) => samples.endTurn(identifier),
	failTurn: (identifier: string) => samples.endTurn(identifier, { stopReason: "limitReached" }),
	ask: (identifier: string) => samples.ask(identifier, requests.shell[0]),
};

for (const [name, happen] of Object.entries(events)) host.on<string>(name, happen);

host.on<{ session: string; request: Ask }>("request", ({ session: identifier, request }) =>
	samples.ask(identifier, request),
);

host.on<{ session: string; message: string }>("leave", ({ session: identifier, message }) =>
	samples.setQueue(identifier, ({ prompts, paused }) => ({
		prompts: prompts.filter((candidate) => candidate.message !== message),
		paused,
	})),
);

host.on<RequestFailure | false>("failing", (failure) => samples.setFailure(failure || undefined));
host.on<boolean>("hold", samples.setHeld);
host.on<boolean>("losing", (loses) => isLosing.set(loses));
host.on<boolean>("keepBack", (isBack) => isKeptBack.set(isBack));

// Sessions whose messages wait, in each state of a queue.
mount(() => (
	<Window
		id="main"
		title="Jade"
		titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}
		defaultSize={{ width: 1200, height: 780 }}
		minSize={{ width: 720, height: 480 }}
	>
		<DuringPress events={events}>
			<Application
				profile="Default"
				sessions={source}
				drafts={drafts}
				preferences={preferences}
				listenToLinks={listenToLinks}
			/>
		</DuringPress>
		<Overlay style={{ pointerEvents: "none" }}>
			<Text testID="calls" class="opacity-0">{`asked: ${calls().join(" | ")}`}</Text>
		</Overlay>
	</Window>
));
