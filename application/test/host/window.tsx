// oxlint-disable-next-line import/no-unassigned-import -- It stops the test before the window claims a host.
import "./own-state";

import type {
	Agent,
	Ask,
	ConfigurationOption,
	ContentBlock,
	FailedPluginsOutcome,
	FileSearchOutcome,
	HostConnection,
	Session as HostSession,
	HostState,
	ListState,
	OpenSessionChanges,
	PluginSettings,
	Project,
	ProjectOutcome,
	QuestionAnswer,
	RequestOutcome,
	SessionCreateParameters,
	SessionOutcome,
	Setting,
	SettingValue,
	TranscriptEntry,
} from "jade-client";

import { Host } from "jade-client";
import { host, mount, signal, Text, View } from "nsh";
import { Window } from "nsh/desktop";

import { applyChanges } from "../../src/host/changes";
import { applySessionChanges, UNOPENED_SESSION } from "../../src/sessions/host-open-session";
import { textOf } from "../../src/sessions/transcript";

const failure = signal<string>();
const state = signal<HostState>({ kind: "connecting" });
const agents = signal<ReadonlyMap<string, Agent>>(new Map());
const plugins = signal<ReadonlyMap<string, PluginSettings>>(new Map());
const projects = signal<ReadonlyMap<string, Project>>(new Map());
const sessions = signal<ReadonlyMap<string, HostSession>>(new Map());
const status = signal<ListState>("loading");

/** How many sessions came with each call, in order. */
const deliveries = signal<number[]>([]);

function follow(host: HostConnection) {
	host.onState((next) => state.set(next));
	host.onAgents((changes) => agents.update((current) => applyChanges(current, changes)));
	host.onPlugins((changes) => plugins.update((current) => applyChanges(current, changes)));
	host.onProjects((changes) => projects.update((current) => applyChanges(current, changes)));

	host.onSessions((changes) => {
		status.set(changes.status);
		deliveries.update((counts) => [...counts, changes.changed.length]);
		sessions.update((current) => applyChanges(current, changes));
	});
}

function describe(session: HostSession): string {
	const identifier = session.project ?? "";
	const project = projects().get(identifier)?.name ?? identifier;

	const state = session.waitingForPerson ? "waits" : session.state;

	return `${project || "No project"}, ${session.agent}: ${state}${session.settlesAfterTurn ? ", then settles" : ""}`;
}

/** The state of an agent, what the person can do about it, and its models with their efforts. */
function describeAgent(agent: Agent): string {
	const models = (agent.models ?? []).map((model) =>
		`${model.value} [${(model.efforts ?? []).map((effort) => effort.value).join(" ")}] ${model.defaultEffort ?? ""}`.trim(),
	);

	// A mode in which the agent never asks ends with an exclamation mark, and the default one comes last.
	const names = (agent.modes ?? []).map((mode) => (mode.unrestricted ? `${mode.value}!` : mode.value));
	const modes = names.length > 0 ? `modes ${names.join(" ")}, ${agent.defaultMode ?? ""}` : "";

	return [agent.identifier, agent.state, agent.version, agent.hint, ...models, modes].filter(Boolean).join(" | ");
}

/** A setting with its type, its value, where that comes from and what is wrong with it. */
function describeSetting({ key, source, control, problem }: Setting): string {
	const value = "value" in control ? JSON.stringify(control.value) : undefined;

	return [key, control.type, value, source, problem].filter(Boolean).join(" | ");
}

/** What the host said when it did not start. */
function reason(): string {
	const current = state();

	return current.kind === "notStarted" ? current.reason : "";
}

function logFile(): string {
	const current = state();

	return ("logFile" in current && current.logFile) || "";
}

let connection: HostConnection | undefined;

try {
	connection = await Host.claim();
	follow(connection);
} catch (error) {
	failure.set(String(error));
}

async function press(action: (host: HostConnection) => Promise<unknown>) {
	try {
		if (connection) await action(connection);
	} catch (error) {
		failure.set(String(error));
	}
}

/** What comes of a request. */
type Outcome = FailedPluginsOutcome | FileSearchOutcome | RequestOutcome | SessionOutcome | ProjectOutcome;

/** What came of the last request that the test sent as an event, or nothing while the host has not answered. */
const outcome = signal<Outcome>();

/** The session that a test names by its project, which is the newest one of it. */
function sessionOf(project: string): string {
	return [...sessions().values()].findLast((session) => (session.project ?? "") === project)?.identifier ?? project;
}

const opened = signal(UNOPENED_SESSION);

/** What each call about an open session carried of its transcript, with the project of the session. */
const carried = signal<string[]>([]);

function describeChanges(project: string, { transcript }: OpenSessionChanges): string {
	const pieces = transcript?.pieces.map(({ content }) => textOf(content)) ?? [];

	return ["carried", project, transcript?.entries.length ?? 0, ...pieces].join(" | ");
}

function describeBlock(block: ContentBlock): string {
	return block.type === "image" ? `image ${block.image} ${block.width}x${block.height}` : textOf(block);
}

function describeEntry(entry: TranscriptEntry): string {
	return entry.type === "message"
		? ["entry", entry.role, ...entry.content.map(describeBlock)].join(" | ")
		: `entry | ${entry.type}`;
}

function describeOption({ category, control }: ConfigurationOption): string {
	return control.type === "select"
		? `option | ${category} | ${control.currentValue} | ${control.choices.length}`
		: `option | ${category}`;
}

function describeAsk(ask: Ask): string {
	if (ask.kind === "permission")
		return ["waiting", ask.identifier, ask.title, ...ask.options.map((option) => option.name)].join(" | ");

	const options = ask.input.type === "choice" ? ask.input.options.map((option) => option.label) : [];

	return ["waiting", ask.identifier, ask.title, ask.input.type, ...options].join(" | ");
}

function describeClosed(ask: Ask): string {
	const answer = ask.kind === "permission" ? ask.selectedOption : ask.answer?.type;

	return ["closed", ask.title, ask.status, ask.answeredBy?.name ?? "nobody", answer ?? "nothing"].join(" | ");
}

/** The status of the open session, what it does, and why the last turn ended. */
function describeOpened(): string {
	const { status, failure, turn } = opened();

	return ["opened", status, failure?.reason, turn?.state, turn?.stopReason].filter(Boolean).join(" | ");
}

host.on<{ project: string }>("open", ({ project }) => {
	opened.set(UNOPENED_SESSION);

	connection?.openSession(sessionOf(project), (changes) => {
		carried.update((texts) => [...texts, describeChanges(project, changes)]);
		opened.update((session) => applySessionChanges(session, changes));
	});
});

async function ask(request: (host: HostConnection) => Promise<Outcome>) {
	outcome.set(undefined);

	if (connection) outcome.set(await request(connection));
}

host.on<SessionCreateParameters>("create", (session) => ask((host) => host.createSession(session)));

host.on<{ project: string; text: string; images?: string[] }>("prompt", ({ project, text, images = [] }) =>
	ask((host) => host.sendPrompt(sessionOf(project), text, images, [], [])),
);

host.on<{ project: string; path: string; mention: string }>("mention", ({ project, path, mention }) =>
	ask((host) =>
		host.sendPrompt(sessionOf(project), mention, [], [], [{ path, kind: "file", start: 0, end: mention.length }]),
	),
);

host.on<{ project: string; isOfProject?: boolean; query: string }>("search", ({ project, isOfProject, query }) =>
	ask((host) =>
		isOfProject ? host.searchProjectFiles(project, query) : host.searchSessionFiles(sessionOf(project), query),
	),
);

/** The first prompt that waits in the open session, unless the test names another. */
type Queued = { project: string; prompt?: string };

const promptOf = ({ prompt }: Queued) => prompt ?? opened().queue.prompts.at(0)?.message ?? "";

host.on<Queued & { text: string; images?: string[] }>("changeQueued", ({ text, images = [], ...queued }) =>
	ask((host) => host.editQueuedPrompt(sessionOf(queued.project), promptOf(queued), text, images, [], [])),
);

host.on<Queued>("removeQueued", (queued) =>
	ask((host) => host.removeQueuedPrompt(sessionOf(queued.project), promptOf(queued))),
);

host.on<Queued>("moveQueued", (queued) =>
	ask((host) => host.moveQueuedPrompt(sessionOf(queued.project), promptOf(queued))),
);

/** What came of adding an image, of making some fit, or of reading one. */
const imageOutcome = signal("");

async function askForImage(request: (host: HostConnection) => Promise<unknown>) {
	imageOutcome.set("");

	if (connection) imageOutcome.set(JSON.stringify(await request(connection)));
}

host.on<{ files: string[] }>("addImageFiles", ({ files }) => askForImage((host) => host.addImageFiles(files)));

host.on<{ bytes: number[] }>("addImage", ({ bytes }) => askForImage((host) => host.addImage(new Uint8Array(bytes))));

host.on<{ images: string[]; mediaTypes: string[] }>("fitImages", ({ images, mediaTypes }) =>
	askForImage((host) => host.fitImages(images, mediaTypes)),
);

host.on<{ project: string; image: string }>("readImage", ({ project, image }) =>
	askForImage((host) => host.readImage(sessionOf(project), image)),
);

host.on<{ project: string }>("settle", ({ project }) => ask((host) => host.settleSession(sessionOf(project))));

host.on<{ project: string }>("bringBack", ({ project }) => ask((host) => host.bringBackSession(sessionOf(project))));

host.on<{ project: string }>("cancel", ({ project }) => ask((host) => host.cancelTurn(sessionOf(project))));

host.on<{ project: string; option: string; value: string; effort?: string }>(
	"choose",
	({ project, option, value, effort }) => ask((host) => host.chooseOption(sessionOf(project), option, value, effort)),
);

host.on<{ project: string; request: string; option: string }>("allow", ({ project, request, option }) =>
	ask((host) => host.answerPermission(sessionOf(project), request, option)),
);

host.on<{ project: string; question: string; answer: QuestionAnswer }>("answer", ({ project, question, answer }) =>
	ask((host) => host.answerQuestion(sessionOf(project), question, answer)),
);

host.on<{ folder: string; name?: string }>("addProject", ({ folder, name }) =>
	ask((host) => host.addProject(folder, name)),
);

host.on<{ project: string; name: string }>("renameProject", ({ project, name }) =>
	ask((host) => host.renameProject(project, name)),
);

host.on<{ project: string; icon?: string }>("chooseProjectIcon", ({ project, icon }) =>
	ask((host) => host.chooseProjectIcon(project, icon)),
);

host.on<{ project: string; color?: string }>("chooseProjectColor", ({ project, color }) =>
	ask((host) => host.chooseProjectColor(project, color)),
);

host.on<{ project: string }>("removeProject", ({ project }) => ask((host) => host.removeProject(project)));

host.on("refresh", () => ask((host) => host.refreshAgents()));

host.on<{ plugin: string; key: string; value?: SettingValue }>("changeSetting", ({ plugin, key, value }) =>
	ask((host) => host.changeSetting(plugin, key, value)),
);

/** Turns the plugin of the agents off or on. */
host.on<{ enabled: boolean; endsWork?: boolean }>("switchPlugin", ({ enabled, endsWork = false }) =>
	ask((host) => host.switchPlugin("scripted", enabled, endsWork)),
);

host.on("failedPlugins", () => ask((host) => host.failedPlugins()));

/** Brings the scripted host back: it stays away until a draft on the disk has this text. */
host.on("callHost", async () => {
	connection?.keepDraft({ identifier: "call", text: "Come back", mentions: [], images: [], comments: [], answers: [] });
	await connection?.flushDrafts();
});

// What `jade-client` gives, as plain texts, without the screens of the application.
mount(() => (
	<Window id="main" title="Host">
		<View class="flex-1 p-4">
			<Text testID="state">{state().kind}</Text>
			<Text testID="reason">{reason()}</Text>
			<Text testID="logFile">{logFile()}</Text>
			<Text testID="failure">{failure() ?? ""}</Text>
			<Text testID="status">{status()}</Text>
			<Text testID="deliveries">{deliveries().join(" ")}</Text>
			<Text testID="outcome">{outcome() ? JSON.stringify(outcome()) : ""}</Text>
			<Text testID="imageOutcome">{imageOutcome()}</Text>
			<Text testID="opened">{describeOpened()}</Text>
			<Each of={[...opened().transcript]}>{(entry) => <Text>{describeEntry(entry())}</Text>}</Each>
			<Each of={[...opened().options]} key={(option) => option.identifier}>
				{(option) => <Text>{describeOption(option())}</Text>}
			</Each>
			<Each of={[...opened().waiting]} key={(ask) => ask.identifier}>
				{(ask) => <Text>{describeAsk(ask())}</Text>}
			</Each>
			<Each of={opened().queue.prompts} key={(prompt) => prompt.message}>
				{(prompt) => <Text testID="queued">{prompt().content.map(describeBlock).join(" | ")}</Text>}
			</Each>
			<Each of={[...opened().closed]}>{(ask) => <Text>{describeClosed(ask())}</Text>}</Each>
			<Each of={carried()}>{(text) => <Text>{text()}</Text>}</Each>
			<Each of={[...agents().values()]} key={(agent) => agent.identifier}>
				{(agent) => <Text testID="agent">{describeAgent(agent())}</Text>}
			</Each>
			<Each of={[...projects().values()]} key={(project) => project.identifier}>
				{(project) => (
					<Text testID="project">
						{[project().name, project().folder, project().icon, project().color].filter(Boolean).join(" | ")}
					</Text>
				)}
			</Each>
			<Each of={[...sessions().values()]} key={(session) => session.identifier}>
				{(session) => (
					<View>
						<Text testID="session">{describe(session())}</Text>
						<View
							role="button"
							accessibilityLabel={`Settle ${session().project}`}
							onPress={() => press((host) => host.settleSession(session().identifier))}
						>
							<Text>Settle</Text>
						</View>
					</View>
				)}
			</Each>
			<Each of={[...plugins().values()]} key={(plugin) => plugin.plugin}>
				{(plugin) => (
					<>
						<Text>{`plugin | ${plugin().plugin} | ${plugin().version} | ${plugin().builtIn}`}</Text>
						<Each of={plugin().settings} key={(setting) => setting.key}>
							{(setting) => <Text>{`${plugin().plugin}.${describeSetting(setting())}`}</Text>}
						</Each>
					</>
				)}
			</Each>
			<View role="button" accessibilityLabel="Try again" onPress={() => press((host) => host.tryAgain())}>
				<Text>Try again</Text>
			</View>
		</View>
	</Window>
));
