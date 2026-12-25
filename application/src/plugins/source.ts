import type { DraftMemory } from "./draft-memory";
import type { HostFailedPlugin, HostPlugin, HostSettingValue, RequestOutcome } from "jade-client";
import type { Accessor } from "nsh";

/** Where the plugins and their settings come from: the host in `host-source.ts`, or the samples in `samples.ts`. */
export type PluginSource = {
	/** The plugins that the host loaded, in its order. */
	all: Accessor<HostPlugin[]>;

	/** Whether they are there. Before that, an empty list does not mean that there are none. */
	isLoaded: Accessor<boolean>;

	/** The plugins that the host could not load. */
	failed: Accessor<HostFailedPlugin[]>;

	/** What the person wrote in the settings and the host does not have. */
	drafts: DraftMemory;

	/** Gives a setting another value, or its default without one. The change comes through `all`. */
	changeSetting: (plugin: string, key: string, value?: HostSettingValue) => Promise<RequestOutcome>;
};
