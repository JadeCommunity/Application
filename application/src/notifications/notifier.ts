import type { NotificationPreferences } from "../preferences/preferences";
import type { Session } from "../sessions/session";
import type { SessionSource } from "../sessions/source";
import type { Happening } from "./events";
import type { NotificationAccess, SystemNotifications } from "./system";
import type { Notice } from "./texts";
import type { Accessor } from "nsh";

import { cleanup, effect, untracked } from "nsh";

import { readFamilies } from "../sessions/family";
import { asks, eventOf, happeningOf, notifiedEvents } from "./events";
import { describeNotice, describeNotices, isEnding } from "./texts";

/**
 * How long an event waits for others, so that agents that end together make one sound. What is over by then, such as a
 * request that another client answered, was never worth a word.
 */
const GATHERING_MILLISECONDS = 1000;

/** How long no window has the keyboard before the person is elsewhere. It goes from one window to another through none. */
const LEAVING_MILLISECONDS = 500;

/** The most sessions of one moment that get a notification each. More of them share one. */
const MOST_ALONE = 2;

/** A notification of one session names it, so that a press opens it also after the application started again. */
const SESSION_PREFIX = "session/";
const SEVERAL_PREFIX = "several/";

type NotifierOptions = {
	sessions: Pick<SessionSource, "all" | "isLoaded" | "summarizeSession">;
	preferences: Accessor<NotificationPreferences>;
	system: SystemNotifications;
	access: NotificationAccess;

	/** Whether a window of the application has the keyboard. Nothing notifies then (D-0051). */
	isFocused: Accessor<boolean>;

	/** The person pressed a notification. It names no session when all that it was about went on. */
	onPress: (session: string | undefined) => void;
};

/** What happened to a session. A later one is another object. */
type Entry = { readonly happening: Happening };

export type Notifier = {
	/** The person has a session in front of them, so nothing has to tell them about it. */
	see: (session: string) => void;
};

/**
 * Tells the person what happens in the sessions while they are elsewhere (D-0051).
 *
 * A notification is about the state of its sessions, and goes when they leave that state: another client answered, the agent
 * works again, the person settled the session, or it was deleted. What was there when the sessions came first is no event.
 */
export function createNotifier(options: NotifierOptions): Notifier {
	const { sessions, preferences, system, access, isFocused, onPress } = options;

	/** The sessions as they were at the last change, once they are there. */
	let known: ReadonlyMap<string, Session> | undefined;

	/** What nobody was told yet, by the session. */
	const happened = new Map<string, Entry>();

	/** The sessions that each notification on the screen or in the notification center is about. */
	const shown = new Map<string, Set<string>>();

	let severalCount = 0;
	let timer: ReturnType<typeof setTimeout> | undefined;

	/** The system may have asked the person in this run. It asks once, whatever they did with the question. */
	let hasAsked = false;

	const canShow = async () => {
		if (!hasAsked) {
			hasAsked = true;

			return access.request();
		}

		await access.refresh();

		return access.permission() === "granted";
	};

	/** Forgets what happened to a session, and takes away a notification that is about no other. */
	const withdraw = (session: string) => {
		happened.delete(session);

		for (const [notification, about] of shown) {
			if (!about.delete(session) || about.size > 0) continue;

			shown.delete(notification);
			void system.close(notification);
		}
	};

	const show = async (notices: readonly Notice[], silent: boolean) => {
		const about = new Set(notices.map(({ session }) => session.identifier));
		const isAlone = notices.length === 1;
		const notification = isAlone
			? SESSION_PREFIX + notices[0].session.identifier
			: SEVERAL_PREFIX + String((severalCount += 1));

		shown.set(notification, about);
		await system.show({
			id: notification,
			...(isAlone ? describeNotice(notices[0]) : describeNotices(notices)),
			silent,
		});
	};

	/**
	 * Reads what happened to a session. It gives nothing when that is over, or when the person does not want to know it. The
	 * host can fail to answer. What waits for the person is known all the same, and why a turn ended is not: the person may
	 * have stopped it.
	 */
	const read = async (identifier: string, entry: Entry): Promise<Notice[]> => {
		const summary = await sessions.summarizeSession(identifier);
		const session = known?.get(identifier);

		if (happened.get(identifier) !== entry) return [];

		happened.delete(identifier);

		if (!session) return [];

		if (!summary) {
			const event = asks.find((kind) => preferences()[kind]);

			return entry.happening === "asks" && event ? [{ session, event }] : [];
		}

		// As they stand now: those under it can have ended since its turn did.
		const { under, parents } = readFamilies([...(known?.values() ?? [])]);
		const place = { isUnder: parents.has(identifier), family: under.get(identifier) };
		const event = eventOf(entry.happening, session, summary, place);

		return event && preferences()[event] ? [{ session, event, summary }] : [];
	};

	const tell = async () => {
		const found = await Promise.all([...happened].map(([session, entry]) => read(session, entry)));
		const notices = found.flat();

		if (notices.length === 0 || isFocused() || !(await canShow()) || isFocused()) return;

		// The question of the system can stay for long.
		const current = notices.filter(({ session }) => known?.get(session.identifier)?.state === session.state);
		const waiting = current.filter(({ event }) => !isEnding(event));
		const failed = current.filter(({ event }) => event === "failed");
		const finished = current.filter(({ event }) => event === "finished");

		// A press opens the first of several.
		const groups = [waiting, [...failed, ...finished]].flatMap((group) =>
			group.length > MOST_ALONE ? [group] : group.map((notice) => [notice]),
		);

		await Promise.all(groups.map((group, index) => show(group, !preferences().sound || index > 0)));
	};

	const gather = () => {
		timer ??= setTimeout(() => {
			timer = undefined;
			void tell();
		}, GATHERING_MILLISECONDS);
	};

	cleanup(() => clearTimeout(timer));

	const compare = (now: ReadonlyMap<string, Session>) => {
		const before = known;
		known = now;

		if (!before) return;

		for (const identifier of before.keys()) if (!now.has(identifier)) withdraw(identifier);

		for (const [identifier, session] of now) {
			const last = before.get(identifier);

			if (last?.state === session.state && last.wokenTooOften === session.wokenTooOften) continue;

			withdraw(identifier);

			const happening = happeningOf(last, session);

			if (!happening || isFocused()) continue;

			happened.set(identifier, { happening });
			gather();
		}
	};

	effect(() => {
		if (!sessions.isLoaded()) return;

		const now = new Map(sessions.all().map((session) => [session.identifier, session]));

		untracked(() => compare(now));
	});

	/** The person went away. From an agent that works, a notification is of use to them for the first time. */
	const leave = () => {
		if (hasAsked || !notifiedEvents.some((event) => preferences()[event])) return;

		if (sessions.all().some(({ state }) => state === "working" || state === "waiting")) void canShow();
	};

	let wasFocused = false;
	let leaving: ReturnType<typeof setTimeout> | undefined;

	effect(() => {
		const focused = isFocused();

		clearTimeout(leaving);

		if (wasFocused && !focused) leaving = setTimeout(leave, LEAVING_MILLISECONDS);

		wasFocused = focused;
	});

	cleanup(() => clearTimeout(leaving));

	system.on("press", ({ id }) => {
		const [first] = shown.get(id) ?? [];

		// The press took it away.
		shown.delete(id);
		onPress(id.startsWith(SESSION_PREFIX) ? id.slice(SESSION_PREFIX.length) : first);
	});

	// What an earlier run left, as after a crash, can be about something that is long over.
	void system.closeAll();

	return { see: withdraw };
}
