import type { AgentName } from "../../../sessions/session";

import { Image } from "nsh";

import claudeCode from "../../../../assets/agents/claude-code.svg";
import pi from "../../../../assets/agents/pi.svg";
import { agentMarkClasses } from "./classes";

const MARKS = { claudeCode, pi };

type AgentMarkProperties = {
	agent: AgentName;

	/** How large it is, in points, where it stands for the agent without its name. */
	size?: number;
};

/** The mark of an agent, or nothing for one that the application does not know. */
export function AgentMark(properties: AgentMarkProperties) {
	const classes = () => agentMarkClasses();

	const source = () => (properties.agent === "unknown" ? undefined : MARKS[properties.agent]);

	return (
		<If when={source()}>
			{(mark) => (
				<Image
					src={mark()}
					class={classes().base()}
					style={properties.size ? { width: properties.size, height: properties.size } : undefined}
				/>
			)}
		</If>
	);
}
