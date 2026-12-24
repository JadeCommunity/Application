import type { SessionSource } from "./source";
import type { HostConnection, HostProject, HostSession } from "jade-client";

import { cleanup, computed, signal } from "nsh";
import { t } from "nsh/i18n";

import { applyChanges } from "../host/changes";
import { createHostLink } from "../host/link";
import { toSession } from "./host-session";

/** How often the ages of the sessions go on without a change of the host. */
const AGE_INTERVAL_MILLISECONDS = 30_000;

/** The sessions of the host of this computer, as they change. */
export function createHostSessions(connection: HostConnection): SessionSource {
	const host = createHostLink(connection);
	const projects = signal<ReadonlyMap<string, HostProject>>(new Map());
	const sessions = signal<ReadonlyMap<string, HostSession>>(new Map());
	const now = signal(Date.now());

	// A list that loads again after the host restarted keeps what it had, so it was loaded all the same.
	const isLoaded = signal(false);
	const loadedLists = new Set<"projects" | "sessions">();
	const listeners: (() => void)[] = [];

	const markLoaded = (list: "projects" | "sessions") => {
		loadedLists.add(list);

		if (isLoaded() || loadedLists.size < 2) return;

		isLoaded.set(true);

		for (const listener of listeners.splice(0)) listener();
	};

	connection.onProjects((changes) => {
		projects.update((current) => applyChanges(current, changes));

		if (changes.status === "ready") markLoaded("projects");
	});

	connection.onSessions((changes) => {
		sessions.update((current) => applyChanges(current, changes));
		now.set(Date.now());

		if (changes.status === "ready") markLoaded("sessions");
	});

	const timer = setInterval(() => now.set(Date.now()), AGE_INTERVAL_MILLISECONDS);
	cleanup(() => clearInterval(timer));

	const all = computed(() => {
		const context = {
			projects: projects(),
			isConnected: host.state().kind === "connected",
			host: t("host.local"),
			untitled: t("newSession.title"),
			now: now(),
		};

		// A session without the name of its project says less than none.
		return isLoaded() ? [...sessions().values()].map((session) => toSession(session, context)) : [];
	});

	return {
		all,
		isLoaded,
		whenLoaded: (listener) => {
			if (isLoaded()) return listener();

			listeners.push(listener);
		},
		hasMessages: false,
		hostName: () => t("host.local"),
		send: () => {},
		start: () => {},
		settle: (identifier) => void connection.settleSession(identifier),
		bringBack: (identifier) => void connection.bringBackSession(identifier),
		host,
	};
}
