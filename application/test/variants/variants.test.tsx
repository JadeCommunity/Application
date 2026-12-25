import type { Way } from "../../src/components/family/context";
import type { StateName } from "./stages";
import type { AccessibilityNode, App } from "nsh/test";

import { expect, open, test } from "nsh/test";

const PERMISSION = "T-0186 A permission shows what it approves";
const QUESTION = "T-0169 Images in the composer and the conversation";
const RING = "T-0182 Ring as a button, and the line of the sidebar";
const WAYS: readonly Way[] = ["list", "composer", "panel"];

/** Until a card takes answers, in milliseconds (T-0191). */
const CARD_READY = 1200;

/** The views that screen readers find, in the order they read them. */
function readable(node: AccessibilityNode | null): AccessibilityNode[] {
	return node === null ? [] : [node, ...node.children.flatMap(readable)];
}

const names = (application: App) => readable(application.accessibility()).map((view) => view.label ?? view.name);
const has = (application: App, name: string) => names(application).some((other) => other.includes(name));

async function show(application: App, state: StateName, way: Way) {
	await application.host.send("state", state);
	await application.host.send("play", false);
	await application.host.send("way", way);
	await application.wait(CARD_READY);
}

async function openAt(state: StateName, way: Way): Promise<App> {
	const application = await open("./window.tsx", { platform: "macos", width: 1200, height: 816 });

	await show(application, state, way);

	return application;
}

const pass = async (application: App, milliseconds: number) => {
	await application.host.send("advance", milliseconds);
	await application.wait(50);
};

const isOpen = (application: App, title: string) => application.shows(`text:${title}`);

test("flips the way and the state with the keys from the composer, and hides the picker", async () => {
	const application = await openAt("ten", "list");

	await application.press("label:Prompt");
	await application.keyboard.press("a");
	await application.keyboard.press("mod+alt+right");
	expect([application.count("id:startedRows"), application.count("id:familyCard")]).toEqual([0, 1]);

	await application.keyboard.press("mod+alt+right");
	await application.wait(CARD_READY);
	expect([application.count("id:familyCard"), application.count("id:familyPanel")]).toEqual([0, 1]);
	expect(application.value("Prompt")).toBe("a");

	await application.keyboard.press("mod+alt+down");
	await application.wait(100);
	expect(isOpen(application, "Notificações: revisão e documentação >> nth=1")).toBe(true);

	await application.keyboard.press("mod+alt+p");
	expect(application.count("id:picker")).toBe(0);
});

for (const way of WAYS)
	test(`goes on by itself until every session reported, in the way ${way}`, async () => {
		const application = await openAt("growing", way);

		for (let second = 0; second < 44; second += 1) await pass(application, 1000);

		expect(isOpen(application, "/Tudo pronto/")).toBe(true);
		expect(application.count("id:report")).toBe(4);
	});

test("folds and unfolds in the list with the pointer and the keyboard", async () => {
	const application = await openAt("ten", "list");
	const rows = () => application.count("id:startedRow");

	expect(rows()).toBe(10);
	await application.press("id:foldFamily");
	expect(rows()).toBe(0);

	// The keyboard comes from the search to the open session.
	await application.press("label:Search sessions");
	await application.keyboard.press("tab");
	await application.keyboard.press("right");
	expect(rows()).toBe(10);

	await application.keyboard.press("down");
	await application.keyboard.press("enter");
	expect(application.count("id:pathParent")).toBe(1);

	await application.keyboard.press("mod+[");
	expect(application.count("id:pathParent")).toBe(0);
});

test("reaches the finished sessions in the list with the arrows", async () => {
	const application = await openAt("ending", "list");

	await application.press("label:Search sessions");
	await application.keyboard.press("tab");
	for (const key of ["down", "down", "right"]) await application.keyboard.press(key);
	expect(application.count("id:startedRow")).toBe(31);

	await application.keyboard.press("down");
	await application.keyboard.press("enter");
	expect(application.count("id:pathParent")).toBe(1);
});

for (const way of WAYS)
	test(`answers the permission where the way ${way} shows it, and the session goes on`, async () => {
		const application = await openAt("ten", way);

		if (way === "list") {
			await application.press(`label:/^${PERMISSION}, /`);
			await application.wait(CARD_READY);
		}

		await application.press("role:button[Allow]");
		await pass(application, 100);
		expect(has(application, "Push the branch again")).toBe(false);
		expect(has(application, "1 waiting for you · 9 working")).toBe(true);

		for (let second = 0; second < 14; second += 1) await pass(application, 1000);

		if (way === "list") await application.keyboard.press("mod+[");

		await application.wait(100);
		expect(isOpen(application, "/T-0186 está em main/")).toBe(true);
	});

test("answers a question on the composer of the supervisor and in the panel", async () => {
	const composer = await openAt("ten", "composer");

	await composer.press("role:button[Reject]");
	await composer.wait(CARD_READY);
	await composer.press("text:Dentro do campo");
	await pass(composer, 100);
	expect(has(composer, "10 working")).toBe(true);

	const panel = await openAt("ten", "panel");

	await panel.press("role:button[Answer]");
	await panel.wait(CARD_READY);
	await panel.press("text:Dentro do campo");
	await pass(panel, 100);
	expect(has(panel, "1 waiting for you · 9 working")).toBe(true);
});

test("opens a session from the card and from the panel, and goes back to its supervisor", async () => {
	const composer = await openAt("ten", "composer");

	await composer.press("id:familyHead");
	expect(composer.count("id:cardRow")).toBe(10);
	await composer.press(`label:/^${RING}, /`);
	await composer.press("id:pathParent");
	expect(composer.count("id:cardRow")).toBe(10);

	await composer.wait(CARD_READY);
	await composer.press("id:asker");
	expect(composer.count("id:pathParent")).toBe(1);

	const panel = await openAt("ten", "panel");

	await panel.press(`label:/^${QUESTION}, /`);
	await panel.wait(CARD_READY);
	expect([panel.count("id:panelItem"), panel.count("id:composer")]).toEqual([0, 2]);

	await panel.press("label:Back to the sessions");
	expect(panel.count("id:panelItem")).toBe(10);
});

for (const way of WAYS)
	test(`stops one session and then all of them in the way ${way}`, async () => {
		const application = await openAt("ten", way);

		if (way === "composer") await application.press("id:familyHead");

		await application.hover(`label:/^${RING}, /`);
		await application.press("id:stopStarted");
		await pass(application, 100);
		expect(has(application, "2 waiting for you · 7 working")).toBe(true);

		await application.press("role:button[Stop all 9]");
		await pass(application, 100);
		expect(has(application, "10 stopped · 34 finished")).toBe(true);
		expect(application.count("id:restLine")).toBe(0);
	});

test("stops the supervisor alone, and one press goes on with what the others reported", async () => {
	const application = await openAt("growing", "list");

	await pass(application, 7000);
	await application.press("label:Stop");
	await pass(application, 100);
	expect(application.count("id:restLine")).toBe(1);
	expect(has(application, "4 working")).toBe(true);

	for (let second = 0; second < 14; second += 1) await pass(application, 1000);

	expect(application.count("id:report")).toBe(0);
	await application.press("role:button[Continue]");
	await pass(application, 100);
	expect(application.count("id:report")).toBeGreaterThan(0);
});

test("stops the supervisor and the others with the button beside its own", async () => {
	const application = await openAt("growing", "list");

	await pass(application, 7000);
	await application.press("id:stopAll");
	await pass(application, 100);
	expect(has(application, "4 stopped")).toBe(true);
	expect(application.count("id:restLine")).toBe(0);
});

test("keeps to the limit of the host, and starts the next one as another ends", async () => {
	const application = await openAt("growing", "list");

	await application.press("label:Settings");
	await application.press("role:tab[MacBook Pro]");
	await application.clear("role:spinbutton[Sessions at the same time]");
	await application.type("role:spinbutton[Sessions at the same time]", "2");
	await application.keyboard.press("enter");
	await show(application, "growing", "list");
	await pass(application, 7500);
	expect(has(application, "2 working")).toBe(true);
	expect(application.shows("text:Start T-0195 The queue in the composer")).toBe(true);

	// The first one reports, and the third one starts in its place.
	for (let second = 0; second < 6; second += 1) await pass(application, 1000);

	expect(has(application, "T-0195 The queue in the composer, Working")).toBe(true);
});

test("says what all of it costs", async () => {
	const application = await openAt("two", "list");

	await application.press("id:contextRing");
	expect(application.shows("text:2 sessions that it started")).toBe(true);
	expect(application.shows("text:$3.24")).toBe(true);
});
