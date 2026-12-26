import type { AgentRefresh } from "../../../sessions/choices";
import type { Agent } from "jade-client";

import { Icon } from "@jade/components/icon";
import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { puzzleIcon, rotateCwIcon, terminalIcon } from "@jade/icons";
import { announce, effect, untracked, View } from "nsh";
import { t } from "nsh/i18n";

import { findAgent } from "../../../sessions/agents";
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
 * has none at all, looking again finds nothing, so it leads to the plugins, which say why.
 */
export function NoAgent(properties: NoAgentProperties) {
	const classes = () => noAgentClasses();
	const hasAgents = () => properties.agents.length > 0;
	const title = () => t(hasAgents() ? "noAgent.title" : "noAgent.none.title");
	const text = () => t(hasAgents() ? "noAgent.text" : "noAgent.none.text");

	// A live region would say nothing, because it shows together with its text.
	effect(() => {
		untracked(() => announce(`${title()}. ${text()}`));
	});

	return (
		<EmptyState
			testID="noAgent"
			place="section"
			tone="fault"
			withoutSign={properties.withoutSign}
			glyph={terminalIcon}
			title={title()}
			text={text()}
			actions={[
				hasAgents()
					? {
							name: "refreshAgents",
							// It is not disabled while the host looks, because that would take the focus of the keyboard away.
							label: t(properties.refresh.isRunning ? "agent.refreshing" : "agent.refresh"),
							symbol: "arrow.clockwise",
							glyph: rotateCwIcon,
							run: properties.refresh.run,
						}
					: {
							name: "openPlugins",
							label: t("settings.plugins.open"),
							symbol: "puzzlepiece.extension",
							glyph: puzzleIcon,
							run: properties.onOpenPlugins,
						},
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
