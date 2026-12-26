import type { SystemNotifications } from "../../src/notifications/system";
import type { SampleSession } from "../../src/sessions/samples";
import type { SessionSource } from "../../src/sessions/source";
import type { StopReason } from "jade-client";
import type { NotificationPermission, ShowNotificationOptions } from "nsh";

import { host, Storage } from "nsh";
import { Application } from "nsh/desktop";

import { requests, sessions } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

/** Sessions that all work, beside those of the fixtures, of which one waits from the start. */
const working = Array.from({ length: 10 }, (_, index): SampleSession => ({
	identifier: `work-${index}`,
	title: `Work ${index}`,
	project: "Host",
	host: "MacBook Pro",
	agent: "pi",
	state: "working",
	ageMinutes: index,
	linesAdded: 0,
	linesRemoved: 0,
	transcript: [],
}));

/** A session whose agent started two others, of which one started another. All of them work. */
const family = [
	["lead", undefined],
	["first", "lead"],
	["second", "lead"],
	["deep", "second"],
].map(([identifier = "", parent], index): SampleSession => ({
	...working[0],
	identifier,
	parent,
	title: `Session ${identifier}`,
	ageMinutes: index,
}));

/** What the test starts with: the answer of the system, how many messages wait in the first of them, and the family. */
type Start = { permission?: NotificationPermission; queued?: number; hasFamily?: boolean };

const {
	permission: start = "granted",
	queued = 0,
	hasFamily = false,
} = JSON.parse((await Storage.getItem("start")) ?? "{}") as Start;

const samples = createSamples([...sessions, ...working, ...(hasFamily ? family : [])], {
	requests,
	queues: {
		"work-0": {
			prompts: Array.from({ length: queued }, (_, index) => ({
				message: `queued-${index}`,
				content: [{ type: "text", text: "Go on." }],
			})),
		},
	},
});

/** What was asked of the system, which the test reads from the storage. */
type Call = { name: string; data?: ShowNotificationOptions | string };

const calls: Call[] = [];

const call = (name: string, data?: Call["data"]) => {
	calls.push({ name, data });
	void Storage.setItem("calls", JSON.stringify(calls));
};

let permission = start;
let press: (notification: string) => void = () => {};

/** The test reads what would show, and is the person who presses it. */
const notifications: SystemNotifications = {
	permission: () => Promise.resolve(permission),
	requestPermission: () => {
		call("request");
		permission = "granted";

		return Promise.resolve(permission);
	},
	show: (notification) => {
		call("show", notification);

		return Promise.resolve(true);
	},
	close: async (notification) => call("close", notification),
	closeAll: async () => call("closeAll"),
	on: (_, listener) => {
		press = (notification) => listener({ id: notification });

		return () => {};
	},
};

host.on<{ session: string; stopReason?: StopReason }>("end", ({ session, stopReason }) =>
	samples.endTurn(session, { stopReason }),
);

host.on<{ session: string; request: "shell" | "question" }>("ask", ({ session, request }) =>
	samples.ask(session, requests.shell[request === "shell" ? 0 : 1]),
);

host.on<string>("wakeTooOften", (session) => {
	samples.endTurn(session, { stopReason: "turnEnded" });
	samples.setQueue(session, () => ({ prompts: [], reports: ["deep"], paused: "wokenTooOften", wakes: 50 }));
});

host.on<string>("wake", (session) => void samples.sendPrompt(session, "A report", []));
host.on<string>("answer", (session) => samples.answerElsewhere(session, "Phone"));
host.on<string>("remove", samples.removeSession);
host.on<string>("prompt", (session) => void samples.sendPrompt(session, "Go on.", []));
host.on<string>("settle", (session) => void samples.settleSession(session));
host.on<string>("press", (notification) => press(notification));
host.on("quit", () => Application.quit());

const silent = new Set<string>();

/** The host never answers for this session, so `jade-client` gives nothing after 3 seconds. */
host.on<string>("silent", (session) => silent.add(session));

const source: SessionSource = {
	...samples,
	summarizeSession: (session) =>
		silent.has(session)
			? new Promise((resolve) => setTimeout(() => resolve(null), 3000))
			: samples.summarizeSession(session),
};

await openWindow(source, { notifications });
