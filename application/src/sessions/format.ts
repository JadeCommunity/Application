import { locale } from "nsh";

const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;

/** A count with the separators of the person's language. */
export function formatCount(count: number): string {
	return count.toLocaleString(locale());
}

/** The largest whole unit of an age in minutes, such as `2h`. */
export function formatAge(minutes: number): string {
	if (minutes >= MINUTES_PER_DAY) return formatDuration(minutes / MINUTES_PER_DAY, "day");

	if (minutes >= MINUTES_PER_HOUR) return formatDuration(minutes / MINUTES_PER_HOUR, "hour");

	return formatDuration(minutes, "minute");
}

function formatDuration(duration: number, unit: "minute" | "hour" | "day"): string {
	return Math.floor(duration).toLocaleString(locale(), { style: "unit", unit, unitDisplay: "narrow" });
}
