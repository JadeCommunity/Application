import type { PluginSource } from "./source";
import type { FailedPlugin, PluginSettings, RequestOutcome, Setting, SettingControl, SettingValue } from "jade-client";

import { signal } from "nsh";

import { createDraftMemory } from "./draft-memory";
import { HOST_SETTINGS } from "./source";

/** What the plugins of the samples are at the start. */
export type SamplePlugins = {
	all: PluginSettings[];
	failed: FailedPlugin[];

	/** The settings of the host. An older one has none. */
	host?: PluginSettings;
};

/** Plugins that live in the application alone. `request` takes the time of a request and fails as the samples do. */
export function createSamplePlugins(
	initial: SamplePlugins,
	request: (run: () => void) => Promise<RequestOutcome>,

	/** What the switch of a plugin does to its agents and to their sessions, as a host does. */
	switchAgents: (plugin: string, enabled: boolean, endsWork: boolean) => Promise<RequestOutcome>,
): PluginSource {
	const all = signal(initial.all);
	const host = signal(initial.host);

	const change = (settings: PluginSettings, key: string, value: SettingValue | undefined): PluginSettings => ({
		...settings,
		settings: settings.settings.map((setting) => (setting.key === key ? changed(setting, value) : setting)),
	});

	return {
		all,
		host,
		isLoaded: () => true,
		failed: () => initial.failed,
		drafts: createDraftMemory(),
		switchPlugin: async (plugin, enabled, endsWork) => {
			const outcome = await switchAgents(plugin, enabled, endsWork);

			if (outcome.kind === "done")
				all.update((plugins) =>
					plugins.map((candidate) =>
						candidate.plugin === plugin
							? { ...candidate, switch: { enabled, source: enabled ? "default" : "client" } }
							: candidate,
					),
				);

			return outcome;
		},
		changeSetting: (plugin, key, value) =>
			request(() => {
				if (plugin === HOST_SETTINGS) return host.update((settings) => settings && change(settings, key, value));

				all.update((plugins) =>
					plugins.map((candidate) => (candidate.plugin === plugin ? change(candidate, key, value) : candidate)),
				);
			}),
	};
}

function changed(setting: Setting, value: SettingValue | undefined): Setting {
	return {
		...setting,
		source: value ? "client" : "default",
		problem: undefined,
		// The value has the type of the control, as a host checks.
		control: { ...setting.control, ...(value ?? { value: defaultOf(setting.control) }) } as SettingControl,
	};
}

function defaultOf(control: SettingControl) {
	if (control.type === "arguments") return [];

	return "default" in control ? control.default : {};
}
