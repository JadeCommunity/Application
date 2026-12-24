import type { HostAsk, HostClosedAsk } from "jade-client";

/** What is attached to a composer: a request, that another client answered the last one, or both. */
export type AttachedCard = {
	request?: HostAsk;
	answeredElsewhere?: HostClosedAsk;
};
