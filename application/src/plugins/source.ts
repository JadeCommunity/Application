import type { DraftMemory } from "./draft-memory";
import type { FailedPlugin, PluginSettings, RequestOutcome, SettingValue } from "jade-client";
import type { Accessor } from "nsh";

/** What names the host where a plugin has its identifier, as in the protocol. No plugin has this one. */
export const HOST_SETTINGS = "host";

/** Where the plugins and their settings come from: the host in `host-source.ts`, or the samples in `samples.ts`. */
export type PluginSource = {
	/** The plugins that the host loaded, in its order. */
	all: Accessor<PluginSettings[]>;

	/** The settings of the host itself (T-0204). An older host has none. */
	host: Accessor<PluginSettings | undefined>;

	/** Whether they are there. Before that, an empty list does not mean that there are none. */
	isLoaded: Accessor<boolean>;

	/** The plugins that the host could not load. */
	failed: Accessor<FailedPlugin[]>;

	/** What the person wrote in the settings and the host does not have. */
	drafts: DraftMemory;

	/**
	 * Turns a plugin on, or off with all that runs of it, and resolves once that is done. While its sessions work or wait,
	 * turning it off fails with `sessionsWorking`, unless the person agreed to end that. `switchPlugin` of `switching.ts` asks.
	 */
	switchPlugin: (plugin: string, enabled: boolean, endsWork: boolean) => Promise<RequestOutcome>;

	/** Gives a setting another value, or its default without one. The change comes through `all`, or through `host`. */
	changeSetting: (plugin: string, key: string, value?: SettingValue) => Promise<RequestOutcome>;
};
