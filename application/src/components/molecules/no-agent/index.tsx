import type { AgentRefresh } from "../../../sessions/choices";
import type { EmptyAction } from "../empty-state/types";
import type { Agent } from "jade-client";

import { Icon } from "@jade/components/icon";
import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { puzzleIcon, rotateCwIcon, terminalIcon } from "@jade/icons";
import { announce, effect, untracked, View } from "nsh";
import { t } from "nsh/i18n";

import { findAgent, isAgentOff } from "../../../sessions/agents";
import { AgentMark } from "../../atoms/agent-mark";
import { besideLine } from "../../text-size";
import { AgentNeed } from "../agent-need";
import { EmptyState } from "../empty-state";
import { noAgentClasses } from "./classes";

type NoAgentProperties = {
	/** The agents of the host, none of which can start. A host whose plugins brought none has an empty list. */
	agents: readonly Agent[];

	refresh: AgentRefresh;
	onOpenPlugins: () => void;

	/** Leaves the sign out, where the room is low. */
	withoutSign?: boolean;
};

/**
 * Says over the composer that no agent can start, what each one needs, and has the host look for them again. When the host
 * has none at all, or the plugins of all of them are off, looking again finds nothing, so it leads to the plugins.
 */
export function NoAgent(properties: NoAgentProperties) {
	const classes = () => noAgentClasses();
	const hasAgents = () => properties.agents.some((agent) => !isAgentOff(agent));
	const isAllOff = () => properties.agents.length > 0 && !hasAgents();

	const title = () => {
		if (isAllOff()) return t("pluginSwitch.allOff.title");

		return t(hasAgents() ? "noAgent.title" : "noAgent.none.title");
	};

	const text = () => {
		if (isAllOff()) return t("pluginSwitch.allOff.text");

		return t(hasAgents() ? "noAgent.text" : "noAgent.none.text");
	};

	const refresh = (): EmptyAction => ({
		name: "refreshAgents",
		// It is not disabled while the host looks, because that would take the focus of the keyboard away.
		label: t(properties.refresh.isRunning ? "agent.refreshing" : "agent.refresh"),
		symbol: "arrow.clockwise",
		glyph: rotateCwIcon,
		run: properties.refresh.run,
	});

	const openPlugins = (): EmptyAction => ({
		name: "openPlugins",
		label: t("settings.plugins.open"),
		symbol: "puzzlepiece.extension",
		glyph: puzzleIcon,
		run: properties.onOpenPlugins,
	});

	// A live region would say nothing, because it shows together with its text.
	effect(() => {
		untracked(() => announce(`${title()}. ${text()}`));
	});

	return (
		<EmptyState
			testID="noAgent"
			place="section"
			// The person turned them off, so nothing is wrong.
			tone={isAllOff() ? undefined : "fault"}
			withoutSign={properties.withoutSign}
			glyph={isAllOff() ? puzzleIcon : terminalIcon}
			title={title()}
			text={text()}
			actions={[
				...(hasAgents() ? [refresh()] : []),
				...(!hasAgents() || properties.agents.some(isAgentOff) ? [openPlugins()] : []),
			]}
		>
			{hasAgents() && (
				<View class={classes().agents()}>
					<SegmentedList label={t("noAgent.agents")}>
						<Each of={properties.agents} key={(agent) => agent.identifier}>
							{(agent) => (
								<SegmentedListItem
									title={agent().name}
									leading={
										<View class={classes().mark()} style={besideLine(22)}>
											<If when={findAgent(agent().identifier) !== "unknown"} else={<Icon glyph={terminalIcon} />}>
												<AgentMark agent={findAgent(agent().identifier)} />
											</If>
										</View>
									}
								>
									<AgentNeed agent={agent()} />
								</SegmentedListItem>
							)}
						</Each>
					</SegmentedList>
				</View>
			)}
		</EmptyState>
	);
}
