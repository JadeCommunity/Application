import "@jade/icons/lucide.woff2";

import type { SampleSession } from "../../src/sessions/samples";
import type { SessionSource } from "../../src/sessions/source";
import type { AgentModel, ImageContent, RequestFailure } from "jade-client";

import { host, mount, Overlay, signal, Text } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { WINDOW_BUTTONS_OFFSET } from "../../src/components/molecules/panel-header/measures";
import { listenToLinks } from "../../src/links/system";
import { openPreferences } from "../../src/preferences/state";
import { agents } from "../../src/sessions/fixtures";
import { agentMessage, personMessage } from "../../src/sessions/messages";
import { copyPicture, pictures } from "../../src/sessions/pictures";
import { createSamples } from "../../src/sessions/samples";

const preferences = await openPreferences("Default");

/** A picture as a transcript names it. The samples show an image from what names it. */
function sent({ file, width, height }: (typeof pictures)[keyof typeof pictures], copy?: number): ImageContent {
	return {
		image: copy === undefined ? file : copyPicture(file, copy),
		mediaType: "image/png",
		length: 0,
		width,
		height,
	};
}

const activity = { host: "MacBook Pro", state: "active", ageMinutes: 3, linesAdded: 0, linesRemoved: 0 } as const;

/** More messages with images than a window shows. */
const many = Array.from({ length: 60 }, (_, index) => [
	personMessage(`question-${index}`, `Picture number ${index + 1}`, [sent(pictures.window, index)]),
	agentMessage(`answer-${index}`, "It shows a window with a list."),
]).flat();

const sessions: SampleSession[] = [
	{
		...activity,
		identifier: "pictures",
		project: "Application",
		title: "Compare the pictures",
		agent: "claudeCode",
		transcript: [
			personMessage("1", "Why is the list narrower than in the drawing?", [sent(pictures.window)]),
			agentMessage(
				"2",
				"The list has a fixed width of **320 points**, and the drawing gives it a third of the window.",
			),
			personMessage("3", "These are the numbers of last week.", [
				sent(pictures.chart),
				sent(pictures.hills),
				sent(pictures.strip),
				sent(pictures.mark),
			]),
			agentMessage("4", "The last two days are the highest ones."),
			personMessage("5", "", [sent(pictures.hills, 0)]),
		],
	},
	{ ...activity, identifier: "many", project: "Host", title: "Many pictures", agent: "claudeCode", transcript: many },
	{
		...activity,
		identifier: "blind",
		project: "Plugins",
		title: "A model without images",
		agent: "claudeCode",
		transcript: [personMessage("1", "Hello"), agentMessage("2", "Hello.")],
	},
];

const [claudeCode, ...others] = agents;

/** A model that takes only one type. */
const narrow: AgentModel = { value: "narrow", name: "Narrow 1", images: { mediaTypes: ["image/jpeg"] } };

const samples = createSamples(sessions, {
	agents: [{ ...claudeCode, models: [...(claudeCode.models ?? []), narrow] }, ...others],
	pickedImages: ["Screenshot.png", "Chart.png", "Hills.jpg"],
	starts: { blind: { agent: "claude-code", model: { model: "haiku" } } },
});

const calls = signal<string[]>([]);
const call = (text: string) => calls.update((current) => [...current, text]);
const nameOf = (file: string) => Object.values(pictures).find((picture) => file.startsWith(picture.file))?.name ?? file;

let fits = true;

/** The samples, with what the window asks of them for the test to read. */
const source: SessionSource = {
	...samples,
	sendPrompt: (session, text, images) => {
		call(`send ${text} with ${images.map(nameOf).join(" ")}`);

		return samples.sendPrompt(session, text, images);
	},
	readImage: (session, image) => {
		call(`read ${nameOf(image)}`);

		return samples.readImage(session, image);
	},
	fitImages: async (files, mediaTypes) => ({ ...(await samples.fitImages(files, mediaTypes)), fit: fits }),
	copyImage: (file) => {
		call(`copy ${nameOf(file)}`);

		return samples.copyImage(file);
	},
	saveImage: (file, name) => {
		call(`save ${nameOf(file)} as ${name}`);

		return samples.saveImage(file, name);
	},
};

host.on<RequestFailure | false>("failing", (failure) => samples.setFailure(failure || undefined));
host.on<boolean>("hold", samples.setHeld);
host.on<boolean>("fits", (next) => {
	fits = next;
});

// Sessions with images in their messages, and models that take all types, one and none.
mount(() => (
	<Window
		id="main"
		title="Jade"
		titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}
		defaultSize={{ width: 1200, height: 780 }}
		minSize={{ width: 720, height: 480 }}
	>
		<Application profile="Default" sessions={source} preferences={preferences} listenToLinks={listenToLinks} />
		<Overlay style={{ pointerEvents: "none" }}>
			<Text testID="calls" class="opacity-0">{`asked: ${calls().join(", ")}`}</Text>
		</Overlay>
	</Window>
));
