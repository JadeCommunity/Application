import type { EmptyAction, EmptyStateProperties } from "./types";
import type { HostState } from "jade-client";

import { fileTextIcon, laptopIcon, rotateCwIcon } from "@jade/icons";
import { t } from "nsh/i18n";

import { explainHost } from "../../../host/texts";

type HostActions = {
	/** The application looks for the host again. */
	trying: boolean;

	onTryAgain: () => void;
	onOpenLog: () => void;
};

/** Whether a host without an answer needs the person, and does not come by itself. */
const isFault = ({ kind }: HostState) => kind === "notStarted" || kind === "versionNotSupported";

/** What the person can do about a host without an answer. */
export function hostActions(state: HostState, { trying, onTryAgain, onOpenLog }: HostActions): EmptyAction[] {
	const actions: EmptyAction[] = [];

	if (isFault(state))
		actions.push({
			name: "tryHostAgain",
			// The button is not off while it tries, because that would take the focus of the keyboard away.
			label: t(trying ? "host.trying" : "host.tryAgain"),
			symbol: "arrow.clockwise",
			glyph: rotateCwIcon,
			run: onTryAgain,
		});

	if ("logFile" in state && state.logFile)
		actions.push({
			name: "openHostLog",
			label: t("host.openLog"),
			symbol: "doc.text",
			glyph: fileTextIcon,
			run: onOpenLog,
		});

	return actions;
}

/** A host without an answer as an empty state, for a place that has nothing to show without it. */
export function hostState(state: HostState, actions: HostActions): Omit<EmptyStateProperties, "place"> {
	const { title, reason } = explainHost(state);
	const waits = state.kind === "reconnecting" ? "emptyState.reconnecting.text" : "emptyState.connecting.text";

	return {
		glyph: laptopIcon,
		title,
		text: isFault(state) ? reason : t(waits),
		tone: isFault(state) ? "fault" : "working",
		actions: hostActions(state, actions),
	};
}
