// Icon of @jade/components names the family of this font, so the import only registers it.
import "@jade/icons/lucide.woff2";

import type { Session } from "../../src/sessions/session";

import { mount } from "nsh";
import { Window } from "nsh/desktop";

import { Application } from "../../src/application";
import { WINDOW_BUTTONS_OFFSET } from "../../src/components/molecules/panel-header/measures";
import { listenToLinks } from "../../src/links/system";
import { openPreferences } from "../../src/preferences/state";
import { sessions } from "../../src/sessions/fixtures";

const preferences = await openPreferences("Default");

const MINUTES_PER_DAY = 24 * 60;
const [example] = sessions;

const long: Session = {
	...example,
	identifier: "long",
	project: "customer-identity-and-access-management",
	title: "Corrigir a sessão que expira enquanto a pessoa ainda escreve uma mensagem longa",
	host: "build-server-for-continuous-integration.internal.example.com",
	ageMinutes: 12,
	linesAdded: 12_480,
	linesRemoved: 0,
};

const old: Session = { ...example, state: "settled", linesAdded: 0, linesRemoved: 3 };

// More sessions than the list has room for, with names longer than their room, one that adds without removing, ages on
// both sides of the week after which a date shows, and the longest wait after a shorter one.
const crowd: Session[] = [
	long,
	{ ...example, identifier: "waits", title: "Waiting since yesterday", ageMinutes: MINUTES_PER_DAY },
	{ ...example, identifier: "working", title: "Short", state: "working", agent: "pi" },
	{ ...old, identifier: "week", title: "A week ago", ageMinutes: 7 * MINUTES_PER_DAY },
	{ ...old, identifier: "date", title: "More than a week ago", ageMinutes: 8 * MINUTES_PER_DAY },
	{ ...old, identifier: "year", title: "More than a year ago", ageMinutes: 400 * MINUTES_PER_DAY },
	...Array.from({ length: 12 }, (_, index) => ({ ...old, identifier: `more-${index}`, title: `Session ${index + 1}` })),
];

mount(() => (
	<Window id="main" title="Jade" titleBar={{ style: "hidden", controlsOffset: WINDOW_BUTTONS_OFFSET }}>
		<Application profile="Default" sessions={crowd} preferences={preferences} listenToLinks={listenToLinks} />
	</Window>
));
