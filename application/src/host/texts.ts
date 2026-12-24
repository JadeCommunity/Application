import type { HostState, HostVersions } from "jade-client";

import { appInfo } from "nsh";
import { t } from "nsh/i18n";

/**
 * What a state of the host means, for the person: what happened, and why or what to do. The installed application has its
 * host in it, so it says another thing than a copy in development when an old one still runs.
 */
export function explainHost(
	state: HostState,
	isDevelopment = appInfo().development,
): { title: string; reason: string } {
	switch (state.kind) {
		case "notStarted":
			// The host says it in its own words, which are in English.
			return { title: t("host.notStarted"), reason: state.reason };
		case "versionNotSupported": {
			const isHostOlder = state.host.maximum < state.application.minimum;
			const versions = { application: formatVersions(state.application), host: formatVersions(state.host) };

			return isHostOlder
				? { title: t("host.older.title"), reason: t(`host.older.${isDevelopment ? "text" : "installed"}`, versions) }
				: { title: t("host.newer.title"), reason: t("host.newer.text", versions) };
		}
		default:
			return { title: t(`host.${state.kind === "reconnecting" ? "reconnecting" : "connecting"}`), reason: "" };
	}
}

/** The versions from the first to the last, such as `1` or `1–2`. */
function formatVersions({ minimum, maximum }: HostVersions): string {
	return minimum === maximum ? String(minimum) : `${minimum}–${maximum}`;
}
