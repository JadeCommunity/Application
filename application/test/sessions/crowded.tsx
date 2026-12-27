import type { SampleSession } from "../../src/sessions/samples";

import { sessions } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

const MINUTES_PER_DAY = 24 * 60;
const [example] = sessions;

const long: SampleSession = {
	...example,
	identifier: "long",
	project: "customer-identity-and-access-management",
	title: "Corrigir a sessão que expira enquanto a pessoa ainda escreve uma mensagem longa",
	host: "build-server-for-continuous-integration.internal.example.com",
	ageMinutes: 12,
	marks: { linesAdded: 12_480, linesRemoved: 0 },
};

const answered: SampleSession = { ...example, state: "active", marks: { linesAdded: 0, linesRemoved: 3 } };

// 23 sessions, the settled ones first and more than the list has room for, with names longer than their room, one that adds without removing, ages
// on both sides of the week after which a date shows, and the longest wait after a shorter one.
const crowd: SampleSession[] = [
	...Array.from({ length: 12 }, (_, index) => ({
		...answered,
		identifier: `more-${index}`,
		title: `Session ${index + 1}`,
		state: "settled" as const,
	})),
	long,
	{ ...example, identifier: "waits", title: "Waiting since yesterday", ageMinutes: MINUTES_PER_DAY },
	{ ...example, identifier: "working", title: "Short", state: "working", agent: "pi" },
	{ ...answered, identifier: "week", title: "A week ago", ageMinutes: 7 * MINUTES_PER_DAY },
	{ ...answered, identifier: "date", title: "More than a week ago", ageMinutes: 8 * MINUTES_PER_DAY },
	{ ...answered, identifier: "year", title: "More than a year ago", ageMinutes: 400 * MINUTES_PER_DAY },
	...Array.from({ length: 5 }, (_, index) => ({
		...answered,
		identifier: `answered-${index}`,
		title: `Answered ${index + 1}`,
		ageMinutes: index,
	})),
];

await openWindow(createSamples(crowd));
