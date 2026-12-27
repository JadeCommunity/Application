import type { App, OpenOptions } from "nsh/test";

import { powerOffIcon, triangleAlertIcon } from "@jade/icons";
import { describe, expect, open, test } from "nsh/test";

const WINDOW: OpenOptions = { platform: "macos", width: 1200, height: 780 };

const SWITCH = "label:Use this plugin";
const PROMPT = "label:Prompt";
const NOTICE = "id:pluginOff";

/** The sessions of the samples: one of Claude Code that waits, and one of Pi that works. */
const WAITING = "Draw the shell on NSH";
const WORKING = "Run plugins in JavaScript";

const isOn = (application: App) => application.accessibility(SWITCH)?.checked === "true";

const openWindow = (options: OpenOptions = {}, window = "./switch-window.tsx") =>
	open(window, { ...WINDOW, ...options });

async function openPlugin(application: App, plugin: string) {
	await application.openWithUrl("jade://settings/plugins");
	await application.press(`id:settings >> text:${plugin}`);
}

/** Turns a plugin off, and agrees to what the question says. */
async function turnOff(application: App, plugin: string) {
	application.onDialog(() => "Turn off");
	await openPlugin(application, plugin);
	await application.press(SWITCH);

	// The switch stands off before the host answered, and the agent of the page goes once it did.
	await application.waitUntil(() => application.count("role:button[Look for agents again]") === 0);
	await application.window("settings").pressClose();
}

const openSession = (application: App, title: string) => application.press(`text:${title} >> nth=0`);

describe("the switch on the page of a plugin", () => {
	test("asks before it ends the work of a session, and keeps the plugin on when the person says so", async () => {
		const application = await openWindow();

		application.onDialog(() => "Keep it on");
		await openPlugin(application, "Pi");
		await application.press(SWITCH);

		expect(application.dialogs().at(0)).toMatchObject({
			title: "Turn off the plugin Pi?",
			message: "1 session is working and stops. The sessions stay in the list, and you can go on reading them.",
		});

		expect(isOn(application)).toBe(true);
	});

	test("says how many sessions wait for the person", async () => {
		const application = await openWindow({ locale: "pt-BR" });

		application.onDialog(() => "Manter ativado");
		await openPlugin(application, "Claude Code");
		await application.press("label:Usar este plugin");

		expect(application.dialogs().at(0)?.message).toBe(
			"1 sessão aguarda você e vai parar. As sessões ficam na lista, e você pode continuar lendo.",
		);
	});

	test("shows what the host did not do, and stands as the host has it", async () => {
		const application = await openWindow();

		await openPlugin(application, "Pi");
		await application.host.send("fail", { reason: "hostAway" });
		await application.press(SWITCH);
		await application.waitFor("text:/^Jade could not turn the plugin off/");

		expect(isOn(application)).toBe(true);
	});

	test("stands as the person left it while the host ends the sessions", async () => {
		const application = await openWindow();

		await openPlugin(application, "Pi");
		await application.host.send("hold", true);
		await application.press(SWITCH);

		expect(isOn(application)).toBe(false);
	});

	test("says in words in the list that a plugin is off", async () => {
		const application = await openWindow();

		await turnOff(application, "Pi");
		await application.openWithUrl("jade://settings/plugins");
		await application.waitFor("role:tabpanel[Plugins]");

		expect(application.count("role:button[/^Pi, Version 0.1.0, Turned off$/]")).toBe(1);
		expect(application.count("role:button[/^Claude Code, Version 0.1.0, Ready$/]")).toBe(1);
	});

	// The list stays behind the page there, and is not drawn again on the way back.
	test("says it in the list of a phone too, as the person goes back to it", async () => {
		const application = await openWindow({ platform: "android", width: 390, height: 844 });

		application.onDialog(() => "Turn off");
		await application.openWithUrl("jade://settings/plugins");
		await application.press("text:Pi");
		await application.press(SWITCH);
		await application.waitUntil(() => application.count("text:Look for agents again") === 0);

		await application.back();
		expect(application.count("label:Pi, Turned off")).toBe(1);

		// Nothing is wrong with it, so it has no sign of a fault.
		expect([application.count(`text:${powerOffIcon}`), application.count(`text:${triangleAlertIcon}`)]).toEqual([1, 0]);
	});

	test("has the name of a plugin without an agent, and promises no sessions of it", async () => {
		const application = await openWindow();

		await openPlugin(application, "Git");
		expect(application.shows("text:Off, it runs nothing.")).toBe(true);
		expect(application.count("text:Agent")).toBe(0);

		await application.press(SWITCH);
		await application.waitUntil(() => !isOn(application));
		await application.press("label:Back to Plugins");
		expect(application.count("role:button[/^Git, Version 0.7.0, Turned off$/]")).toBe(1);
	});

	test("cannot change what the configuration file of the host says, and is not there on an older host", async () => {
		const application = await openWindow({}, "./switch-in-file.tsx");

		await openPlugin(application, "Pi");
		expect(application.count("role:switch")).toBe(0);
		expect(application.shows("text:/plugins.pi.enabled/")).toBe(true);

		await application.press("label:Back to Plugins");
		await application.press("id:settings >> text:Claude Code");
		expect(application.shows("text:Use this plugin")).toBe(false);
	});
});

describe("a session whose plugin is off", () => {
	test("can be read, says why nobody can write, and goes on once the plugin is on", async () => {
		const application = await openWindow();

		await openSession(application, WORKING);
		await application.type(PROMPT, "half");
		await turnOff(application, "Pi");

		expect(application.shows("text:Start with the runner.")).toBe(true);
		expect(application.shows("text:The plugin Pi is off. Turn it on to go on with this session.")).toBe(true);
		expect(application.count(PROMPT)).toBe(0);

		// What waited still does, and nothing on the screen lets it go.
		expect(application.shows("text:Queue paused: the plugin is off.")).toBe(true);
		expect(application.count("role:button[Continue]")).toBe(0);

		await application.press("role:button[Turn on]");
		await application.waitFor(PROMPT);

		expect([application.count(NOTICE), application.value(PROMPT)]).toEqual([0, "half"]);
		expect(application.shows("text:Queue paused: the agent did not finish.")).toBe(true);
	});

	test("leaves the sessions of the other plugin as they are", async () => {
		const application = await openWindow();

		await turnOff(application, "Pi");
		await openSession(application, WAITING);

		expect([application.count(NOTICE), application.count(PROMPT)]).toEqual([0, 1]);
	});

	test("says over the conversation that the host did not turn it on", async () => {
		const application = await openWindow();

		await turnOff(application, "Pi");
		await openSession(application, WORKING);
		await application.host.send("fail", { reason: "hostAway" });
		await application.press("role:button[Turn on]");
		await application.waitFor("text:/^Jade could not turn the plugin on/");

		expect(application.count(NOTICE)).toBe(1);
	});

	test("has no button when the configuration file of the host turned it off", async () => {
		const application = await openWindow({}, "./switch-in-file.tsx");

		await openSession(application, WORKING);

		expect(application.shows("text:/^The configuration file of the host turns the plugin Pi off/")).toBe(true);
		expect(application.count("role:button[Turn on]")).toBe(0);
	});
});

describe("a new session", () => {
	test("goes to an agent that is on, and back to its own once that is", async () => {
		const application = await openWindow();

		await openSession(application, WORKING);
		await application.keyboard.press("mod+n");
		await application.type(PROMPT, "go");
		const before = application.accessibility("id:agentPicker")?.name;

		await turnOff(application, "Claude Code");
		const during = application.accessibility("id:agentPicker")?.name;

		expect(before).not.toBe(during);

		await openPlugin(application, "Claude Code");
		await application.press(SWITCH);
		await application.window("settings").pressClose();

		expect(application.accessibility("id:agentPicker")?.name).toBe(before);
	});

	test("leads to the plugins while all of them are off", async () => {
		const application = await openWindow();

		await turnOff(application, "Claude Code");
		await turnOff(application, "Pi");
		await application.keyboard.press("mod+n");

		expect(application.shows("text:Every agent is turned off")).toBe(true);
		expect(application.count("role:button[Look for agents again]")).toBe(0);

		await application.type(PROMPT, "go");
		await application.keyboard.press("enter");
		expect(application.value(PROMPT)).toBe("go");

		await application.press("role:button[Open the plugins]");
		await application.waitFor("role:tabpanel[Plugins]");
	});
});
