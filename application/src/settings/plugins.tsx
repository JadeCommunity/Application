import type { PluginSource } from "../plugins/source";
import type { SessionSource } from "../sessions/source";
import type { Setting, SettingControlProperties, SettingsLink, SettingsPage, SettingsSection } from "./pages";
import type { Agent, Setting as HostSetting, PluginSettings, SwitchState } from "jade-client";
import type { Accessor } from "nsh";

import { Icon } from "@jade/components/icon";
import { powerOffIcon, puzzleIcon, triangleAlertIcon } from "@jade/icons";
import { computed, platform, signal } from "nsh";
import { t } from "nsh/i18n";

import { AgentMark } from "../components/atoms/agent-mark";
import { SettingNote } from "../components/atoms/setting-note";
import { SettingValue } from "../components/atoms/setting-value";
import { AgentStatus, describeStatus } from "../components/molecules/agent-status";
import { hasControl, isWideControl, PluginSetting } from "../components/molecules/plugin-setting";
import { canReset } from "../components/molecules/plugin-setting/properties";
import { PluginSwitch } from "../components/molecules/plugin-switch";
import { RefreshAgents } from "../components/molecules/refresh-agents";
import { agentsOf, describeSetting, namePlugin, nameSetting } from "../plugins/names";
import { isPluginOff, switchPlugin } from "../plugins/switching";
import { findAgent } from "../sessions/agents";
import { explainFailure } from "../sessions/failures";
import { follow } from "./follow";

export const PLUGINS_PAGE = "plugins";

type PluginPagesOptions = Pick<SessionSource, "agents" | "plugins" | "refreshAgents">;

/** The page with every plugin of the host, and a page for each that loaded, with its agent and its settings (D-0107). */
export function pluginPages(options: PluginPagesOptions): Accessor<SettingsPage[]> {
	return computed(() => [listPage(options), ...options.plugins.all().map((plugin) => pluginPage(plugin, options))]);
}

function listPage(options: PluginPagesOptions): SettingsPage {
	const { all, failed, isLoaded } = options.plugins;
	const section = (title: () => string, plugins: PluginSettings[]): SettingsSection[] =>
		plugins.length === 0 ? [] : [{ title, settings: plugins.map((plugin) => pluginLink(plugin, options)) }];

	const sections: SettingsSection[] = [
		...section(
			() => t("settings.plugins.builtIn"),
			all().filter((plugin) => plugin.builtIn),
		),
		...section(
			() => t("settings.plugins.others"),
			all().filter((plugin) => !plugin.builtIn),
		),
	];

	if (failed().length > 0)
		sections.push({
			title: () => t("settings.plugins.failed.title"),
			description: () => t("settings.plugins.failed.description"),
			settings: failed().map((plugin) => ({
				key: plugin.plugin,
				title: () => namePlugin(plugin.plugin),
				description: () => "",
				problem: () => t("settings.plugins.failed.reason", { reason: plugin.reason }),
			})),
		});

	if (sections.length === 0)
		sections.push({
			title: () => t("settings.plugins.title"),
			description: () => (isLoaded() ? "" : t("settings.plugins.away")),
			settings: [],
			empty: () =>
				isLoaded()
					? { glyph: puzzleIcon, title: t("emptyState.plugins.title"), text: t("emptyState.plugins.text") }
					: undefined,
		});

	return {
		identifier: PLUGINS_PAGE,
		icon: puzzleIcon,
		title: () => t("settings.plugins.title"),
		words: () => t("settings.plugins.words"),
		sections,
	};
}

const pageOf = (plugin: PluginSettings) => `${PLUGINS_PAGE}/${plugin.plugin}`;

/** The row of a plugin: its mark, its name, its version and how its agents are. */
function pluginLink(plugin: PluginSettings, options: PluginPagesOptions): SettingsLink {
	const agents = () => agentsOf(plugin.plugin, options.agents());

	// A phone keeps the list behind the page of the plugin, where the person turns it off.
	const isOff = () => {
		const current = options.plugins.all().find((candidate) => candidate.plugin === plugin.plugin);

		return isPluginOff(current ?? plugin);
	};

	return {
		page: pageOf(plugin),
		title: () => namePlugin(plugin.plugin, options.agents()),
		// A phone has it on the page of the plugin.
		description: () => (platform.desktop ? t("settings.plugins.version", { version: plugin.version }) : ""),
		mark: () => (
			<If when={findAgent(plugin.plugin) !== "unknown"} else={<Icon glyph={puzzleIcon} />}>
				<AgentMark agent={findAgent(plugin.plugin)} />
			</If>
		),
		details: () => (
			<>
				<If
					when={isOff()}
					else={
						<Each of={agents()} key={(agent) => agent.identifier}>
							{(agent) => <AgentStatus agent={agent()} named={agents().length > 1} inButton />}
						</Each>
					}
				>
					<SettingNote icon={powerOffIcon} text={t("pluginSwitch.off")} />
				</If>
				<If when={options.plugins.drafts.hasProblem(plugin.plugin)}>
					<SettingNote attention icon={triangleAlertIcon} text={t("settings.plugins.unsent")} />
				</If>
			</>
		),
		facts: () => [
			...(isOff() ? [t("pluginSwitch.off")] : agents().flatMap((agent) => describeStatus(agent, agents().length > 1))),
			...(options.plugins.drafts.hasProblem(plugin.plugin) ? [t("settings.plugins.unsent")] : []),
		],
	};
}

function pluginPage(plugin: PluginSettings, options: PluginPagesOptions): SettingsPage {
	const agents = agentsOf(plugin.plugin, options.agents());
	const sections: SettingsSection[] = [];

	if (plugin.switch)
		sections.push({
			title: () => t("pluginSwitch.section"),
			settings: [switchSetting(plugin, plugin.switch, options)],
		});

	// Nobody looks for the agents of a plugin that is off, so there is nothing to say of them.
	if (agents.length > 0 && !isPluginOff(plugin))
		sections.push({
			title: () => t(agents.length === 1 ? "settings.plugins.agent" : "settings.plugins.agents"),
			settings: agents.map((agent) => agentSetting(agent, options)),
		});

	sections.push({
		title: () => t("settings.plugins.settings"),
		description: () =>
			t(plugin.settings.length > 0 ? "settings.plugins.nextStart" : "settings.plugins.withoutSettings"),
		settings: plugin.settings.map((setting) => pluginSetting(plugin.plugin, setting, options.plugins)),
	});

	return {
		identifier: pageOf(plugin),
		parent: PLUGINS_PAGE,
		icon: puzzleIcon,
		title: () => namePlugin(plugin.plugin, options.agents()),
		words: () => t("settings.plugins.words"),
		sections,
	};
}

/** Whether the plugin is on. An older host has no switch. */
function switchSetting({ plugin }: PluginSettings, state: SwitchState, options: PluginPagesOptions): Setting {
	const isInFile = state.source === "file";
	const name = () => namePlugin(plugin, options.agents());

	return {
		// A choice that the file has now takes another control.
		key: `switch ${isInFile}`,
		title: () => t("pluginSwitch.label"),
		// The agents of a plugin that is off stay in the list.
		description: () =>
			t(
				agentsOf(plugin, options.agents()).length > 0
					? "pluginSwitch.description"
					: "pluginSwitch.descriptionWithoutAgent",
			),
		note: () => (isInFile ? t("settings.plugins.setInFile", { key: `plugins.${plugin}.enabled` }) : undefined),
		control: ({ onProblem, ...properties }) => {
			const current = follow(
				() => options.plugins.all().find((candidate) => candidate.plugin === plugin)?.switch,
				state,
			);

			if (isInFile)
				return <SettingValue text={t(current().enabled ? "settings.plugins.on" : "settings.plugins.off")} />;

			const change = async (enabled: boolean) => {
				onProblem();

				const outcome = await switchPlugin(options.plugins, { plugin, name: name() }, enabled);

				if (outcome.kind === "failed")
					onProblem(explainFailure({ action: enabled ? "turnOn" : "turnOff", reason: outcome.failure }));

				return outcome.kind === "done";
			};

			return <PluginSwitch {...properties} isOn={current().enabled} onSwitch={change} />;
		},
	};
}

/** How an agent is, with the button that has the host look for its agents again. */
function agentSetting(agent: Agent, options: PluginPagesOptions): Setting {
	return {
		key: agent.identifier,
		title: () => agent.name,
		description: () => (agent.version ? t("settings.plugins.version", { version: agent.version }) : ""),
		details: () => {
			const current = follow(() => options.agents().find(({ identifier }) => identifier === agent.identifier), agent);

			return <AgentStatus agent={current()} />;
		},
		value: () => agent.version ?? "",
		action: ({ onProblem }) => {
			const { isRunning, run } = createRefresh(options.refreshAgents, onProblem);

			return {
				label: () => t(isRunning() ? "agent.refreshing" : "agent.refresh"),
				isRunning,
				run,
			};
		},
		control: (properties) => {
			const { isRunning, run } = createRefresh(options.refreshAgents, properties.onProblem);

			return <RefreshAgents refresh={{ isRunning: isRunning(), run }} />;
		},
	};
}

/** Has the host look for its agents again, once at a time. */
function createRefresh(
	refresh: SessionSource["refreshAgents"],
	onProblem: SettingControlProperties["onProblem"],
): { isRunning: Accessor<boolean>; run: () => void } {
	const isRunning = signal(false);

	const look = async () => {
		if (isRunning()) return;

		isRunning.set(true);
		onProblem();

		const outcome = await refresh();

		isRunning.set(false);

		if (outcome.kind === "failed") onProblem(explainFailure({ action: "refresh", reason: outcome.failure }));
	};

	return { isRunning, run: () => void look() };
}

/** What the row of a setting shows besides its control. */
type SettingTexts = Pick<Setting, "title" | "description"> & {
	/** Where the file of the configuration has it. */
	place: string;
};

function pluginSetting(plugin: string, setting: HostSetting, source: PluginSource): Setting {
	return hostSetting(plugin, setting, source, () => source.all().find((candidate) => candidate.plugin === plugin), {
		title: () => nameSetting(setting),
		description: () => describeSetting(setting),
		place: `plugins.${plugin}.settings.${setting.key}`,
	});
}

/** A setting that the host gives as data, of a plugin or its own. `find` gives those that it is among, as they are now. */
export function hostSetting(
	plugin: string,
	setting: HostSetting,
	source: PluginSource,
	find: () => PluginSettings | undefined,
	{ title, description, place }: SettingTexts,
): Setting {
	const { key, control } = setting;
	const isInFile = setting.source === "file";

	const problem = () => {
		if (!setting.problem) return undefined;

		return t(isInFile ? "settings.plugins.problems.inFile" : "settings.plugins.problems.kept", {
			problem: setting.problem,
		});
	};

	return {
		// Another type, or a value that the file sets now, takes another control.
		key: [key, control.type, isInFile].join(" "),
		title,
		description,
		options: () => (control.type === "text" ? control.choices.map((choice) => choice.label) : []),
		wide: isWideControl(control.type),
		isList: isWideControl(control.type) && !isInFile,
		isUnder: !hasControl(control.type) || (isWideControl(control.type) && isInFile),
		choice:
			control.type === "text" && control.choices.length > 0 && !isInFile
				? ({ onProblem }) => {
						const current = follow(() => find()?.settings.find((candidate) => candidate.key === key), setting);
						const text = () => {
							const shown = current().control;

							return shown.type === "text" ? shown : control;
						};

						const change = async (value: string | undefined) => {
							onProblem();

							const outcome = await source.changeSetting(
								plugin,
								key,
								value === undefined ? undefined : { type: "text", value },
							);

							if (outcome.kind === "failed") onProblem(explainFailure({ action: "setting", reason: outcome.failure }));
						};

						return {
							options: () => text().choices.map(({ value, label }) => ({ value, title: label })),
							value: () => text().value,
							pick: (value) => void change(value),
							reset: () => {
								if (!canReset(current())) return undefined;

								return { label: t("settings.plugins.reset"), run: () => void change(undefined) };
							},
						};
					}
				: undefined,
		problem,
		note: () => (isInFile ? t("settings.plugins.setInFile", { key: place }) : undefined),
		control: (properties) => {
			const current = follow(
				() => find()?.settings.find((candidate) => candidate.key === key && candidate.control.type === control.type),
				setting,
			);

			return (
				<PluginSetting
					label={properties.label}
					describedBy={properties.describedBy}
					setting={current()}
					takeDraft={(saved) => source.drafts.take(plugin, `${key} ${control.type}`, saved)}
					onProblem={properties.onProblem}
					onChange={(value) => source.changeSetting(plugin, key, value)}
				/>
			);
		},
	};
}
