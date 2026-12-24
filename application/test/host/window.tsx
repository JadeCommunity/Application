// oxlint-disable-next-line import/no-unassigned-import -- It stops the test before the window claims a host.
import "./own-state";

import type {
	HostAnswer,
	HostConnection,
	HostNewSession,
	HostProject,
	HostSession,
	HostState,
	ListState,
	RequestOutcome,
	SessionOutcome,
} from "jade-client";

import { Host } from "jade-client";
import { host, mount, signal, Text, View } from "nsh";
import { Window } from "nsh/desktop";

import { applyChanges } from "../../src/host/changes";

const failure = signal<string>();
const state = signal<HostState>({ kind: "connecting" });
const projects = signal<ReadonlyMap<string, HostProject>>(new Map());
const sessions = signal<ReadonlyMap<string, HostSession>>(new Map());
const status = signal<ListState>("loading");

/** How many sessions came with each call, in order. */
const deliveries = signal<number[]>([]);

function follow(host: HostConnection) {
	host.onState((next) => state.set(next));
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

	return `${project}, ${session.agent}: ${session.waitingForPerson ? "waits" : session.state}`;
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

/** What came of the last request that the test sent as an event, or nothing while the host has not answered. */
const outcome = signal<RequestOutcome | SessionOutcome>();

/** The session that a test names by its project, which is the newest one of it. */
function sessionOf(project: string): string {
	return [...sessions().values()].findLast((session) => session.project === project)?.identifier ?? project;
}

async function ask(request: (host: HostConnection) => Promise<RequestOutcome | SessionOutcome>) {
	outcome.set(undefined);

	if (connection) outcome.set(await request(connection));
}

host.on<HostNewSession>("create", (session) => ask((host) => host.createSession(session)));

host.on<{ project: string; text: string }>("prompt", ({ project, text }) =>
	ask((host) => host.sendPrompt(sessionOf(project), text)),
);

host.on<{ project: string }>("cancel", ({ project }) => ask((host) => host.cancelTurn(sessionOf(project))));

host.on<{ project: string; option: string; value: string }>("choose", ({ project, option, value }) =>
	ask((host) => host.chooseOption(sessionOf(project), option, value)),
);

host.on<{ project: string; request: string; option: string }>("allow", ({ project, request, option }) =>
	ask((host) => host.answerPermission(sessionOf(project), request, option)),
);

host.on<{ project: string; question: string; answer: HostAnswer }>("answer", ({ project, question, answer }) =>
	ask((host) => host.answerQuestion(sessionOf(project), question, answer)),
);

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
			<View role="button" accessibilityLabel="Try again" onPress={() => press((host) => host.tryAgain())}>
				<Text>Try again</Text>
			</View>
		</View>
	</Window>
));
