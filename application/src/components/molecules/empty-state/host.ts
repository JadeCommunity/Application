import type { EmptyStateProperties } from "./types";
import type { HostState } from "jade-client";

import { fileTextIcon, laptopIcon, rotateCwIcon } from "@jade/icons";
import { t } from "nsh/i18n";

import { explainHost } from "../../../host/texts";

type HostActions = { trying: boolean; onTryAgain: () => void; onOpenLog: () => void };

/** What a host without an answer looks like as an empty state. */
export function hostState(state: HostState, actions: HostActions): Omit<EmptyStateProperties, "place"> {
	const { title, reason } = explainHost(state);
	const isFault = state.kind === "notStarted" || state.kind === "versionNotSupported";
	const waits = state.kind === "reconnecting" ? "emptyState.reconnecting.text" : "emptyState.connecting.text";

	return {
		glyph: laptopIcon,
		title,
		text: isFault ? reason : t(waits),
		tone: isFault ? "fault" : "working",
		before: [t("emptyState.rail.noHost")],
		after: [t("emptyState.rail.sessions")],
		actions: [
			...(isFault
				? [
						{
							label: t(actions.trying ? "host.trying" : "host.tryAgain"),
							glyph: rotateCwIcon,
							symbol: "arrow.clockwise",
							run: actions.onTryAgain,
						},
					]
				: []),
			...("logFile" in state && state.logFile
				? [{ label: t("host.openLog"), glyph: fileTextIcon, symbol: "doc.text", run: actions.onOpenLog }]
				: []),
		],
	};
}
