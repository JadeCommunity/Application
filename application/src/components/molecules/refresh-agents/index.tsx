import type { AgentRefresh } from "../../../sessions/choices";

import { Button } from "@jade/components/button";
import { t } from "nsh/i18n";

type RefreshAgentsProperties = {
	refresh: AgentRefresh;

	variant?: "secondary" | "primary";

	/** Where the button sits in its parent, as classes of layout. */
	class?: string;
};

/** The button that has the host look for its agents again, with one name wherever it stands. */
export function RefreshAgents(properties: RefreshAgentsProperties) {
	return (
		<Button
			variant={properties.variant}
			// It is not disabled while the host looks, because that would take the focus of the keyboard away.
			label={t(properties.refresh.isRunning ? "agent.refreshing" : "agent.refresh")}
			class={properties.class}
			onPress={properties.refresh.run}
		/>
	);
}
