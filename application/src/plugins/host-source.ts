import type { HostLink } from "../host/link";
import type { PluginSource } from "./source";
import type { HostConnection, HostFailedPlugin, HostPlugin } from "jade-client";

import { effect, signal } from "nsh";

import { applyChanges } from "../host/changes";
import { createDraftMemory } from "./draft-memory";

/** The plugins of the host of this computer, as they change. */
export function createHostPlugins(connection: HostConnection, host: HostLink): PluginSource {
	const plugins = signal<ReadonlyMap<string, HostPlugin>>(new Map());
	const isLoaded = signal(false);
	const failed = signal<HostFailedPlugin[]>([]);

	connection.onPlugins((changes) => {
		plugins.update((current) => applyChanges(current, changes));

		if (changes.status === "ready") isLoaded.set(true);
	});

	// A host loads its plugins once, as it starts, and the one that comes back can be another.
	effect(() => {
		if (host.state().kind !== "connected") return;

		void connection.failedPlugins().then((outcome) => {
			if (outcome.kind === "done") failed.set(outcome.plugins);
		});
	});

	return {
		all: () => [...plugins().values()],
		isLoaded,
		failed,
		drafts: createDraftMemory(),
		changeSetting: (plugin, key, value) => connection.changeSetting(plugin, key, value),
	};
}
