import type { AgentName } from "../../../sessions/session";

import { Image } from "nsh";

import claudeCode from "../../../../assets/agents/claude-code.svg";
import pi from "../../../../assets/agents/pi.svg";
import { classes } from "./classes";

const MARKS = { claudeCode, pi };

type AgentMarkProperties = {
	agent: AgentName;
};

export function AgentMark(properties: AgentMarkProperties) {
	return <Image src={MARKS[properties.agent]} class={classes()} />;
}
