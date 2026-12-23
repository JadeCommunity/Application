import type { Session } from "./session";

import { locale } from "nsh";
import { t } from "nsh/i18n";

const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;

/** A count with the separators of the language that shows. */
export function formatCount(count: number): string {
	return count.toLocaleString(shownLocale());
}

/** An age in minutes, as short as it can be: `now`, or its largest whole unit, such as `2h`. */
export function formatAge(minutes: number): string {
	if (minutes < 1) return describeAge(minutes);

	const { duration, unit } = measureAge(minutes);

	return duration.toLocaleString(shownLocale(), { style: "unit", unit, unitDisplay: "narrow" });
}

/** An age in minutes in whole words, for screen readers: `now` or `2 hours ago`. */
export function describeAge(minutes: number): string {
	const { duration, unit } = measureAge(minutes);

	return new Intl.RelativeTimeFormat(shownLocale(), { numeric: "auto" }).format(-duration, unit);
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

function measureAge(minutes: number): { duration: number; unit: "second" | "minute" | "hour" | "day" } {
	if (minutes >= MINUTES_PER_DAY) return { duration: Math.floor(minutes / MINUTES_PER_DAY), unit: "day" };

	if (minutes >= MINUTES_PER_HOUR) return { duration: Math.floor(minutes / MINUTES_PER_HOUR), unit: "hour" };

	if (minutes >= 1) return { duration: Math.floor(minutes), unit: "minute" };

	return { duration: 0, unit: "second" };
}
