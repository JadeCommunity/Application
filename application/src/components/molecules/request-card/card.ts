import type { AgentRequest, AnsweredRequest } from "../../../sessions/control-source";

/** What is attached to a composer: a request, that another client answered the last one, or both. */
export type AttachedCard = {
	request?: AgentRequest;
	answeredElsewhere?: AnsweredRequest;
};
