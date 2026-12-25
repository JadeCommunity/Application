import type { PluginSource } from "./source";
import type {
	HostFailedPlugin,
	HostPlugin,
	HostSetting,
	HostSettingControl,
	HostSettingValue,
	RequestOutcome,
} from "jade-client";

import { signal } from "nsh";

import { createDraftMemory } from "./draft-memory";

/** What the plugins of the samples are at the start. */
export type SamplePlugins = {
	all: HostPlugin[];
	failed: HostFailedPlugin[];
};

/** Plugins that live in the application alone. `request` takes the time of a request and fails as the samples do. */
export function createSamplePlugins(
	initial: SamplePlugins,
	request: (run: () => void) => Promise<RequestOutcome>,
): PluginSource {
	const all = signal(initial.all);

	const change = (plugin: string, key: string, value: HostSettingValue | undefined) =>
		all.update((plugins) =>
			plugins.map((candidate) =>
				candidate.identifier === plugin
					? {
							...candidate,
							settings: candidate.settings.map((setting) => (setting.key === key ? changed(setting, value) : setting)),
						}
					: candidate,
			),
		);

	return {
		all,
		isLoaded: () => true,
		failed: () => initial.failed,
		drafts: createDraftMemory(),
		changeSetting: (plugin, key, value) => request(() => change(plugin, key, value)),
	};
}

function changed(setting: HostSetting, value: HostSettingValue | undefined): HostSetting {
	return {
		...setting,
		source: value ? "profile" : "default",
		problem: undefined,
		// The value has the kind of the control, as a host checks.
		control: { ...setting.control, value: value ? value.value : defaultOf(setting.control) } as HostSettingControl,
	};
}

function defaultOf(control: HostSettingControl) {
	if (control.kind === "arguments" || control.kind === "variables") return [];

	return control.kind === "unknown" ? undefined : control.default;
}
