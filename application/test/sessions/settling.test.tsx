import type { AccessibilityNode, App } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

import { sessions as data } from "../../src/sessions/fixtures";
import { groupSessions } from "../../src/sessions/groups";
import { createSamples } from "../../src/sessions/samples";
import { settlingName, settlingOf } from "../../src/sessions/session";
import { createSessions } from "../../src/sessions/state";
import { defaultThemes } from "../../src/themes/theme";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;

const SETTLE = "label:Settle the session";
const BRING_BACK = "label:Bring the session back";
const THREAT_MODEL = "text:Update the threat model >> nth=0";

function readable(node: AccessibilityNode | null): AccessibilityNode[] {
	return node === null ? [] : [node, ...node.children.flatMap(readable)];
}

/** The headings of the groups and the titles under them, with the state that each row says. */
function list(application: App): string[] {
	return readable(application.accessibility()).flatMap((view) => {
		// The title of the open session is a heading of its own.
		if (view.role === "header") return view.current ? [] : [`# ${view.name}`];

		const [row, title, state] = /^(.+), (Waiting for you|Active|Working|Settled)[,.]/.exec(view.name) ?? [];

		return view.role === "button" && row !== undefined ? [`${title}: ${state}`] : [];
	});
}

/** The name of what has the mark of the open session: its row, or the heading of the group that hides it. */
function marked(application: App, colorScheme: "light" | "dark" = "light"): string[] {
	const mint = `${defaultThemes[colorScheme].colors.primary}14`;

	return readable(application.accessibility()).flatMap(({ role, name }) =>
		role === "button" && application.viewStyle(`role:button[${name}]`)?.backgroundColor === mint ? [name] : [],
	);
}

/** Settles or brings back the open session with its command. */
async function runCommand(application: App, name: string) {
	await application.keyboard.press("mod+k");
	await application.press(`role:option[${name}]`);
}

test("moves a session between the states only as the person and its turns do", async () => {
	const samples = createSamples(data);
	const sessions = createSessions(samples);
	const stateOf = (identifier: string) => sessions.find(identifier)?.state;

	// The turn ends.
	samples.endTurn("runner");
	expect(stateOf("runner")).toBe("active");
	expect(groupSessions(sessions.all()).map(({ state, count }) => [state, count])).toEqual([
		["waiting", 1],
		["active", 2],
		["settled", 1],
	]);

	// Settle and bring back.
	await sessions.settleSession("runner");
	expect(stateOf("runner")).toBe("settled");
	await sessions.bringBackSession("runner");
	expect(stateOf("runner")).toBe("active");

	// What waits for the person is not out of the way before its turn ends, and an answer to it keeps its wait.
	await sessions.settleSession("shell");
	expect(sessions.find("shell")).toMatchObject({ state: "waiting", settlesAfterTurn: true });
	await sessions.bringBackSession("shell");
	expect(sessions.find("shell")).toMatchObject({ state: "waiting", settlesAfterTurn: false });
	await sessions.sendPrompt("shell", "Yes", [], [], []);
	expect(stateOf("shell")).toBe("waiting");

	// A prompt clears the mark of a settled one (D-0041).
	await sessions.sendPrompt("recordings", "Once more", [], [], []);
	expect(sessions.find("recordings")).toMatchObject({ state: "working", ageMinutes: 0 });
});

test("offers to settle every session that is not settled and will not be, and to take that back", () => {
	const offers = (["waiting", "active", "working", "settled", undefined] as const).map((state) => [
		settlingOf({ state }),
		settlingOf({ state, settlesAfterTurn: true }),
		settlingName({ state }),
	]);

	expect(offers).toEqual([
		["settle", "bringBack", "settleAfterTurn"],
		["settle", "bringBack", "settle"],
		["settle", "bringBack", "settleAfterTurn"],
		["bringBack", "bringBack", "bringBack"],
		[undefined, undefined, "settle"],
	]);

	expect(settlingName({ state: "working", settlesAfterTurn: true })).toBe("keep");
	expect(settlingOf(undefined)).toBeUndefined();
	expect(settlingOf({ state: "active", keepsState: true })).toBeUndefined();
});

test("settles a session once its turn ends, says so meanwhile, and keeps it with another press", async () => {
	const application = await open("./changing.tsx", WINDOW);
	const title = "text:Run plugins in JavaScript";
	const settle = "label:Settle the session when the agent is done";
	const keep = "label:Keep the session active";
	const row = () => list(application).find((name) => name.startsWith("Run plugins"));
	const saysSo = () => readable(application.accessibility()).some(({ name }) => /Settles when the agent/.test(name));

	await application.hover(title);
	await application.press(settle);
	expect([row(), saysSo(), application.count("id:settlingMark")]).toEqual([
		"Run plugins in JavaScript: Working",
		true,
		1,
	]);

	await application.press(keep);
	expect([saysSo(), application.count("id:settlingMark")]).toEqual([false, 0]);

	await application.press(settle);
	await application.hover("label:Search sessions");
	await application.host.send("endTurn", "runner");
	expect(list(application)).toContain("# Settled 2");
});

test("shows a session whose turn ended among the active ones, and the keyboard goes with its row", async () => {
	const application = await open("./changing.tsx", WINDOW);

	await application.press("label:Search sessions");
	await application.keyboard.press("tab");
	expect(list(application).slice(-3)).toEqual(["# Working", "Run plugins in JavaScript: Working", "# Settled 1"]);

	await application.host.send("endTurn", "runner");
	expect(list(application).slice(2)).toEqual([
		"# Active",
		"Run plugins in JavaScript: Active",
		"Update the threat model: Active",
		"# Settled 1",
	]);

	expect(marked(application)).toHaveLength(1);

	// The row that has the keyboard shows its button.
	expect(application.count(SETTLE)).toBe(1);
	await application.keyboard.press("right");
	await application.keyboard.press("enter");
	expect(list(application)).toContain("# Settled 2");
});

describe("a press during which the list changes", () => {
	const RUNNER = "text:Run plugins in JavaScript >> nth=0";
	const SETTLE_LATER = "label:Settle the session when the agent is done";
	const KEEP = "label:Keep the session active";

	/** The list with another session open, and what happens as the next press goes down. */
	async function openList(event?: string, value?: string): Promise<App> {
		const application = await open("./changing.tsx", WINDOW);

		await application.press(THREAT_MODEL);

		if (event) await application.host.send("duringPress", { event, value });

		return application;
	}

	test("opens the session whose turn ended", async () => {
		const application = await openList("endTurn", "runner");

		await application.press(RUNNER);
		expect(list(application).slice(2, 4)).toEqual(["# Active", "Run plugins in JavaScript: Active"]);
		expect(marked(application).join()).toMatch(/^Run plugins in JavaScript, Active/);
	});

	test("opens the session that went into the folded group with its turn", async () => {
		const application = await openList();

		await application.hover(RUNNER);
		await application.press(SETTLE_LATER);
		await application.hover("label:Search sessions");
		await application.host.send("duringPress", { event: "endTurn", value: "runner" });
		await application.press(RUNNER);
		expect(marked(application)).toEqual(["Settled 2, with the open session"]);
	});

	test("does what the button said as it went down", async () => {
		const settles = await openList();

		await settles.hover(RUNNER);
		await settles.host.send("duringPress", { event: "endTurn", value: "runner" });
		await settles.press(SETTLE_LATER);
		expect(list(settles)).toContain("# Settled 2");

		const keeps = await openList();

		await keeps.hover(RUNNER);
		await keeps.press(SETTLE_LATER);
		await keeps.host.send("duringPress", { event: "endTurn", value: "runner" });
		await keeps.press(KEEP);
		await keeps.hover("label:Search sessions");
		expect(list(keeps)).toContain("Run plugins in JavaScript: Active");
		expect(list(keeps)).toContain("# Settled 1");
	});

	test("moves no row under the pointer until the press ends, however it ends", async () => {
		const application = await openList("ask", "runner");
		const before = list(application);
		const place = application.layout(THREAT_MODEL)?.y;

		await application.dragAndHold(THREAT_MODEL, { x: 0, y: 0 });
		await application.wait(300);
		expect([list(application), application.layout(THREAT_MODEL)?.y]).toEqual([before, place]);

		await application.drop();
		await application.wait(100);
		expect(list(application)).toContain("Run plugins in JavaScript: Waiting for you");

		await application.host.send("duringPress", { event: "endTurn", value: "runner" });
		await application.drag(THREAT_MODEL, { x: 200, y: 0 });
		await application.host.send("remove", "runner");
		await application.wait(100);
		expect(application.count(RUNNER)).toBe(0);
	});

	test("opens nothing when the session is gone", async () => {
		const application = await openList("remove", "runner");

		await application.press(RUNNER);
		expect(application.count(RUNNER)).toBe(0);
		expect(marked(application).join()).toMatch(/^Update the threat model/);
	});
});

test("settles a session with a press, and takes it back with another in the same place", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);
	const row = () => application.layout(THREAT_MODEL)?.y;
	const before = list(application);
	const place = row();

	expect([application.count(SETTLE), application.shows("1d")]).toEqual([0, true]);

	await application.type("Prompt", "a");
	await application.hover(THREAT_MODEL);
	const button = application.layout(SETTLE);
	expect(button).toMatchObject({ width: 24, height: 24, clipped: false });

	await application.press(SETTLE);
	expect(list(application)).toContain("# Settled 2");
	expect(list(application)).toContain("Update the threat model: Settled");
	expect(row()).toBe(place);
	expect(application.layout(BRING_BACK)).toEqual(button);

	await application.press(BRING_BACK);
	expect(list(application)).toEqual(before);
	expect(application.layout(SETTLE)).toEqual(button);

	// The rows close the gap once the pointer is away from the list.
	await application.press(SETTLE);
	await application.hover("label:Prompt");
	expect(list(application)).toEqual([
		before[0],
		before[1],
		"# Working",
		"Run plugins in JavaScript: Working",
		"# Settled 2",
	]);

	// The press took nothing from the composer, and opened nothing.
	await application.keyboard.press("b");
	expect(application.value("Prompt")).toBe("ab");
	expect(application.shows("The window has two parts:")).toBe(true);
});

test("brings a session back from its group, and offers to settle later for one that waits or works", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);

	await application.press("text:Settled");
	await application.hover("text:Replay the recordings of Pi");
	expect(application.count(SETTLE)).toBe(0);
	await application.press(BRING_BACK);
	await application.hover("label:Prompt");
	expect(list(application).slice(2)).toEqual([
		"# Active",
		"Replay the recordings of Pi: Active",
		"Update the threat model: Active",
		"# Working",
		"Run plugins in JavaScript: Working",
	]);

	for (const title of ["Draw the shell on NSH", "Run plugins in JavaScript"]) {
		await application.hover(`text:${title} >> nth=0`);
		expect([title, application.count(SETTLE), application.count(BRING_BACK)]).toEqual([title, 0, 0]);
		expect(application.count("label:Settle the session when the agent is done")).toBe(1);
	}
});

test("settles several sessions in a row without moving the next one under the pointer", async () => {
	const application = await open("./crowded.tsx", WINDOW);
	const third = "text:Answered 3 >> nth=0";
	const place = application.layout(third)?.y;

	for (const title of ["Answered 1", "Answered 2"]) {
		await application.hover(`text:${title} >> nth=0`);
		await application.press(SETTLE);
	}

	expect([application.layout(third)?.y, application.count(BRING_BACK)]).toEqual([place, 2]);

	await application.hover("label:Prompt");
	expect(application.count("text:Answered 1")).toBe(0);
	expect(list(application)).toContain("# Settled 14");
});

for (const colorScheme of ["light", "dark"] as const)
	test(`keeps the open session open and marked when it is settled, in ${colorScheme}`, async () => {
		const application = await open("../../src/samples.tsx", { ...WINDOW, colorScheme });
		const active = "Update the threat model, Active, yesterday. Documentation, Claude Code on MacBook Pro";
		const settled = active.replace("Active", "Settled");
		const isOpen = () => application.shows("Name the new repositories in the threat model.");

		await application.press(THREAT_MODEL);
		await application.type("Prompt", "a");
		await runCommand(application, "Settle the session");
		expect([marked(application, colorScheme), isOpen()]).toEqual([["Settled 2, with the open session"], true]);

		await application.press("text:Settled");
		expect(marked(application, colorScheme)).toEqual([settled]);

		await application.press("text:Settled");
		expect(marked(application, colorScheme)).toEqual(["Settled 2, with the open session"]);

		await runCommand(application, "Bring the session back");
		expect([marked(application, colorScheme), isOpen()]).toEqual([[active], true]);

		await application.keyboard.press("b");
		expect(application.value("Prompt")).toBe("ab");
	});

test("names the command by what it does to the open session, and dims it where there is nothing to do", async () => {
	const application = await open("../../src/samples.tsx", { ...WINDOW, locale: "pt-BR" });
	const command = async (search: string, name: string) => {
		await application.keyboard.press("mod+k");
		await application.type("Buscar sessões e comandos", search);

		const enabled = application.enabled(`role:option[${name}]`);
		await application.keyboard.press("mod+k");

		return enabled;
	};

	expect(await command("arquivar", "Encerrar a sessão quando o agente terminar")).toBe(true);
	await application.press(THREAT_MODEL);
	expect(await command("archive", "Encerrar a sessão")).toBe(true);

	await runCommand(application, "Encerrar a sessão");
	expect(await command("restaurar", "Reabrir a sessão")).toBe(true);

	await application.keyboard.press("mod+n");
	expect(await command("encerrar", "Encerrar a sessão")).toBe(false);
});

test("makes a settled session work again with a prompt", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);

	await application.openWithUrl("jade://session/recordings");
	expect(list(application)).toContain("Replay the recordings of Pi: Settled");

	await application.type("Prompt", "Once more");
	await application.press("Send");
	expect(list(application).slice(-3)).toEqual([
		"# Working",
		"Replay the recordings of Pi: Working",
		"Run plugins in JavaScript: Working",
	]);
});

test("opens the first session of the list, whatever comes first in the data", async () => {
	const application = await open("./crowded.tsx", WINDOW);

	expect(marked(application)).toEqual([
		"Waiting since yesterday, Waiting for you, yesterday. Application, Claude Code on MacBook Pro",
	]);
});

test("folds the settled sessions under their count, and keeps the group as the person left it", async () => {
	const application = await open("./crowded.tsx", WINDOW);
	const rows = () => list(application).filter((row) => row.endsWith(": Settled")).length;
	const isExpanded = () =>
		readable(application.accessibility()).find(({ role, name }) => role === "button" && name === "Settled 12")
			?.expanded;

	expect([list(application).at(-1), rows(), isExpanded()]).toEqual(["# Settled 12", 0, false]);

	await application.press("text:Settled");
	expect([rows(), isExpanded()]).toEqual([12, true]);

	for (let press = 0; press < 2; press += 1) await application.keyboard.press("mod+b");
	expect(rows()).toBe(12);

	await application.press("text:Settled");
	for (let press = 0; press < 2; press += 1) await application.keyboard.press("mod+b");
	expect(rows()).toBe(0);

	// What opens comes in sight, and the person can fold the group over it.
	await application.openWithUrl("jade://session/more-11");
	expect(rows()).toBe(12);
	await application.press("text:Settled");
	expect(rows()).toBe(0);
	for (let press = 0; press < 2; press += 1) await application.keyboard.press("mod+b");
	expect(rows()).toBe(0);
});

test("shows what a search finds in the folded group, and folds it again after the search", async () => {
	const application = await open("../../src/samples.tsx", WINDOW);

	await application.type("Search sessions", "recordings");
	expect(list(application)).toEqual(["# Settled 1", "Replay the recordings of Pi: Settled"]);

	// Nothing to fold: what the search found shows.
	const headings = readable(application.accessibility()).filter(({ name }) => name === "Settled 1");
	expect(headings.map(({ expanded }) => expanded)).toEqual([undefined]);

	await application.keyboard.press("escape");
	expect(list(application).at(-1)).toBe("# Settled 1");
});
