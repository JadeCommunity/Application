import type { Session } from "../sessions/session";
import type { NotifiedEvent } from "./events";
import type { SessionSummary } from "jade-client";

import { t } from "nsh/i18n";

import { isOneOf } from "../host/known";
import { nameAgent } from "../sessions/agents";
import { formatCount } from "../sessions/format";

/** A session that the person is told about, and why. */
export type Notice = {
	session: Session;
	event: NotifiedEvent;

	/** What the host says about it, unless it did not answer. */
	summary?: SessionSummary;
};

type NotificationText = { title: string; body: string };

/** The endings that have a text of their own. A newer host can have others. */
const ENDINGS = ["limitReached", "refused", "agentExited", "hostStopped"] as const;

/** How many sessions a notification about several names. The system cuts a longer text. */
const NAMED_SESSIONS = 3;

export function isEnding(event: NotifiedEvent): boolean {
	return event === "finished" || event === "failed";
}

/**
 * The text of a notification about one session. It says what the agent asks for and never repeats a command, a file or an
 * answer, because a notification can show on a locked screen.
 */
export function describeNotice({ session, event, summary }: Notice): NotificationText {
	const agent = nameAgent(session.agent);
	const isPaused = session.wokenTooOften === true;
	const text = isPaused ? t("notifications.wokenTooOften", { agent }) : describeEvent(event, summary, agent);
	const queue =
		!isPaused && isEnding(event) && summary && summary.queued > 0 ? ` ${t("notifications.queueWaits")}` : "";
	const project = session.project === undefined ? "" : `${session.project} · `;

	return { title: session.title, body: project + text + queue };
}

/** The text of one notification about several sessions, which all wait for the person or all ended. */
export function describeNotices(notices: readonly Notice[]): NotificationText {
	const names = notices.slice(0, NAMED_SESSIONS).map(({ session }) => session.title);
	const more = notices.length - names.length;

	return {
		title: describeCount(notices),
		body: [...names, ...(more > 0 ? [t("notifications.more", { count: formatCount(more) })] : [])].join(" · "),
	};
}

function describeCount(notices: readonly Notice[]): string {
	const count = formatCount(notices.length);
	const failed = notices.filter(({ event }) => event === "failed").length;

	if (!isEnding(notices[0].event)) return t("notifications.severalWait", { count });

	if (failed === 0) return t("notifications.severalFinished", { count });

	if (failed === notices.length) return t("notifications.severalFailed", { count });

	return t("notifications.severalEnded", { count, failed: formatCount(failed) });
}

function describeEvent(event: NotifiedEvent, summary: SessionSummary | undefined, agent: string): string {
	if (!summary) return t("turn.waiting", { agent });

	const { waiting, stopReason } = summary;

	switch (event) {
		case "finished":
			return t("notifications.finished", { agent });
		case "failed":
			return t(`notifications.failed.${isOneOf(ENDINGS, stopReason) ? stopReason : "other"}`, { agent });
		default:
			return t(`notifications.asks.${waiting[0]}`, { agent });
	}
}
