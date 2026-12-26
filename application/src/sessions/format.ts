import type { Session } from "./session";
import type { Cost } from "jade-client";

import { locale } from "nsh";
import { t } from "nsh/i18n";

const MILLISECONDS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;

/** Up to so many minutes a duration has its seconds too. */
const PRECISE_MINUTES = 10;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR;
const MINUTES_PER_WEEK = 7 * MINUTES_PER_DAY;
const MILLISECONDS_PER_MINUTE = 60_000;

const CURRENCY_CODE = /^[A-Z]{3}$/i;

/** The smallest part that a whole percentage can write, and one with a decimal. */
const SMALLEST_PERCENTAGE = 0.01;
const SMALLEST_SHARE = 0.001;

/** More than what a product of two numbers is off by: 0.29 times 100 is a hair under 29. One token is far more than this. */
const ROUNDING_ERROR = 1e-9;

/** A count with the separators of the language that shows. */
export function formatCount(count: number): string {
	return count.toLocaleString(shownLocale());
}

/** A large count in a few characters, such as `84K`. */
export function formatShortCount(count: number): string {
	return count.toLocaleString(shownLocale(), { notation: "compact" });
}

/** A large count as the rows of a table have it, with a decimal that `formatShortCount` leaves out, such as `50.6K`. */
export function formatPreciseCount(count: number): string {
	return count.toLocaleString(shownLocale(), { notation: "compact", maximumFractionDigits: 1 });
}

/** A part from 0 to 1 with one decimal, such as `4.9%`. One that is there and would be `0.0%` is `<0.1%`. */
export function formatShare(part: number): string {
	const format = (shown: number) =>
		shown.toLocaleString(shownLocale(), { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });

	return part > 0 && part < SMALLEST_SHARE ? `<${format(SMALLEST_SHARE)}` : format(part);
}

/**
 * A part from 0 to 1 as a whole percentage. It rounds down, so that only the whole is `100%`, and one that is there and would
 * be `0%` is `<1%`.
 */
export function formatPercentage(part: number): string {
	const format = (shown: number) => shown.toLocaleString(shownLocale(), { style: "percent" });

	return part > 0 && part < SMALLEST_PERCENTAGE
		? `<${format(SMALLEST_PERCENTAGE)}`
		: format(Math.floor(part * 100 + ROUNDING_ERROR) / 100);
}

/**
 * How long something took, in the words of a person: `6 s`, `2 min 5 s`, `1 h 6 min`, or that it was less than a second. From
 * ten minutes on the seconds say nothing.
 */
export function formatDuration(milliseconds: number): string {
	if (milliseconds < MILLISECONDS_PER_SECOND) return t("duration.short");

	const seconds = Math.round(milliseconds / MILLISECONDS_PER_SECOND);
	const hasSeconds = seconds < PRECISE_MINUTES * SECONDS_PER_MINUTE;
	const minutes = hasSeconds ? Math.floor(seconds / SECONDS_PER_MINUTE) : Math.round(seconds / SECONDS_PER_MINUTE);

	const [hours, rest] = [Math.floor(minutes / MINUTES_PER_HOUR), minutes % MINUTES_PER_HOUR];
	const last = hasSeconds ? seconds % SECONDS_PER_MINUTE : 0;

	const parts = [
		...(hours > 0 ? [t("duration.hours", { hours: formatCount(hours) })] : []),
		...(rest > 0 ? [t("duration.minutes", { minutes: formatCount(rest) })] : []),
		...(last > 0 ? [t("duration.seconds", { seconds: formatCount(last) })] : []),
	];

	return parts.join(" ");
}

/** An amount of money, such as `$0.31`. One under a cent keeps its first digit that is not zero. */
export function formatCost({ amount, currency }: Cost): string {
	const digits = amount > 0 && amount < 0.01 ? { maximumSignificantDigits: 1 } : {};

	// `Intl` throws on what does not look like the code of a currency, and an agent may count in credits.
	if (!CURRENCY_CODE.test(currency)) return `${amount.toLocaleString(shownLocale(), digits)} ${currency}`;

	return amount.toLocaleString(shownLocale(), { style: "currency", currency, ...digits });
}

/** A number of any size with the decimals that it has, as a field shows it: without separators. */
export function formatNumber(number: number): string {
	return number.toLocaleString(shownLocale(), { useGrouping: false, maximumFractionDigits: 15 });
}

/** An age in minutes, as short as it can be: `now`, its largest whole unit, such as `2h`, or its date after a week. */
export function formatAge(minutes: number): string {
	if (minutes > MINUTES_PER_WEEK) return formatDate(minutes, "short");

	if (minutes < 1) return describeAge(minutes);

	const { duration, unit } = measureAge(minutes);

	return duration.toLocaleString(shownLocale(), { style: "unit", unit, unitDisplay: "narrow" });
}

/** An age in minutes in whole words, for screen readers: `now`, `2 hours ago`, or its date after a week. */
export function describeAge(minutes: number): string {
	if (minutes > MINUTES_PER_WEEK) return formatDate(minutes, "long");

	const { duration, unit } = measureAge(minutes);

	return new Intl.RelativeTimeFormat(shownLocale(), { numeric: "auto" }).format(-duration, unit);
}

/**
 * The state of a session in a few words. One that waits says for how long, such as `Waiting, 2h`, and one that runs no
 * turn how long ago it last changed, such as `Settled, 2h`.
 */
export function formatState(session: Session): string {
	return t(`commandCenter.states.${session.state}`, { age: formatAge(session.ageMinutes) });
}

/** A text with the paths in `folder` from there on, because the start of a long path hides the name of its file. */
export function shortenPaths(text: string, folder: string | undefined): string {
	return folder ? text.replaceAll(`${folder}/`, "") : text;
}

/** The first letter of a name, as a capital of the language that shows. */
export function formatInitial(name: string): string {
	return name.slice(0, 1).toLocaleUpperCase(shownLocale());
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

function formatDate(minutes: number, month: "short" | "long"): string {
	const today = new Date();
	const date = new Date(today.getTime() - minutes * MILLISECONDS_PER_MINUTE);
	const year = date.getFullYear() === today.getFullYear() ? undefined : "numeric";

	return date.toLocaleDateString(shownLocale(), { day: "numeric", month, year });
}
