import type { HostState } from "jade-client";

import { announce, effect, untracked } from "nsh";

import { explainHost } from "../../../host/texts";
import { EmptyPage } from "../empty-state";
import { hostState } from "../empty-state/host";

type HostProblemProperties = {
	/** The state of a host that did not start, or whose version is not supported. */
	state: HostState;

	/** The application looks for the host again. */
	trying: boolean;

	onTryAgain: () => void;
	onOpenLog: () => void;
};

/** What shows in place of the conversation when there is no host and so no session: what happened and what to do. */
export function HostProblem(properties: HostProblemProperties) {
	// A live region would say nothing, because it shows together with its text.
	effect(() => {
		const { title, reason } = explainHost(properties.state);

		untracked(() => announce(`${title}. ${reason}`));
	});

	return <EmptyPage {...hostState(properties.state, properties)} />;
}
