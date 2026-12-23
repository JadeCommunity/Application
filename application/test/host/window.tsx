import type { HostConnection, HostProject, HostSession, HostState, ListState } from "jade-client";

import { Host } from "jade-client";
import { mount, signal, Text, View } from "nsh";
import { Window } from "nsh/desktop";

// Otherwise this window would use the host and the sessions of the person who runs the test.
if (!process.env.XDG_STATE_HOME?.startsWith("/tmp/"))
	throw new Error("These tests need a state directory of their own: run `devenv tasks run application:host-test`.");

const failure = signal<string>();
const state = signal<HostState>({ kind: "connecting" });
const projects = signal<ReadonlyMap<string, HostProject>>(new Map());
const sessions = signal<ReadonlyMap<string, HostSession>>(new Map());
const status = signal<ListState>("loading");

/** How many sessions came with each call, in order. */
const deliveries = signal<number[]>([]);

function merge<Item extends { identifier: string }>(
	current: ReadonlyMap<string, Item>,
	changes: { changed: Item[]; removed: string[] },
): ReadonlyMap<string, Item> {
	const next = new Map(current);

	for (const item of changes.changed) next.set(item.identifier, item);

	for (const identifier of changes.removed) next.delete(identifier);

	return next;
}

function follow(host: HostConnection) {
	host.onState((next) => state.set(next));
	host.onProjects((changes) => projects.update((current) => merge(current, changes)));

	host.onSessions((changes) => {
		status.set(changes.status);
		deliveries.update((counts) => [...counts, changes.changed.length]);
		sessions.update((current) => merge(current, changes));
	});
}

function describe(session: HostSession): string {
	const project = projects().get(session.project)?.name ?? session.project;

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

async function press(action: (host: HostConnection) => Promise<void>) {
	try {
		if (connection) await action(connection);
	} catch (error) {
		failure.set(String(error));
	}
}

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
