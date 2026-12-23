import type { Session } from "./session";

import { locale } from "nsh";
import { t } from "nsh/i18n";

const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;

/** A count with the separators of the language that shows. */
export function formatCount(count: number): string {
	return count.toLocaleString(shownLocale());
}

/** The largest whole unit of an age in minutes, such as `2h`. */
export function formatAge(minutes: number): string {
	if (minutes >= MINUTES_PER_DAY) return formatDuration(minutes / MINUTES_PER_DAY, "day");

	if (minutes >= MINUTES_PER_HOUR) return formatDuration(minutes / MINUTES_PER_HOUR, "hour");

	return formatDuration(minutes, "minute");
}

/** The state of a session in words. A settled one says how long ago it last changed, such as `2h`. */
export function formatState(session: Session): string {
	return session.state === "settled" ? formatAge(session.ageMinutes) : t(`sessionRow.${session.state}`);
}

/**
 * The language to write numbers and dates in, which is the one of the texts. The person's own region decides where the
 * texts have none, so British English keeps its dates.
 */
function shownLocale(): string {
	const language = t("language");

	return locale().startsWith(`${language}-`) ? locale() : language;
}

function formatDuration(duration: number, unit: "minute" | "hour" | "day"): string {
	return Math.floor(duration).toLocaleString(shownLocale(), { style: "unit", unit, unitDisplay: "narrow" });
}
