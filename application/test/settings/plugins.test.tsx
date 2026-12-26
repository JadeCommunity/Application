import type { AccessibilityNode, App, OpenOptions } from "nsh/test";

import { expect, open, test } from "nsh/test";

const DESKTOP: OpenOptions = { platform: "macos", width: 1200, height: 780 };

const BACK = "label:Back to Plugins";

/** The value of the variable that the configuration file of the samples sets. */
const SECRET = "made-up-region";

/** Opens the page of the plugins, or that of one of them. */
async function openPlugins(plugin?: string, options: OpenOptions = {}): Promise<App> {
	const application = await open("./plugins-window.tsx", { ...DESKTOP, ...options });

	await application.keyboard.press("mod+,");
	await application.press("role:tab[Plugins]");

	if (plugin) await application.press(`text:${plugin}`);

	return application;
}

/** Leaves the page of the open plugin and comes back, so that what shows is what the host has. */
async function openAgain(application: App, plugin: string) {
	await application.press(BACK);
	await application.press(`text:${plugin}`);
}

async function replace(application: App, field: string, value: string) {
	await application.clear(field);
	await application.type(field, value);
}

const isOpen = (application: App, page: string) => application.count(`role:tabpanel[${page}]`) === 1;

const resets = (application: App, title: string) => application.count(`label:/^Restore the default of ${title}:/`);

/** Everything that screen readers find in the settings, as one text. */
function heard(application: App): string {
	const list = (node: AccessibilityNode): string[] => [
		[node.name, node.label, node.value, node.description].join(" "),
		...node.children.flatMap(list),
	];

	const settings = application.accessibility("id:settings");

	return settings ? list(settings).join("\n") : "";
}

test("lists each plugin with its version, how its agent is and what to do about it", async () => {
	const application = await openPlugins();

	for (const text of [
		"Included with Jade",
		"Claude Code",
		"Ready",
		"Needs you to sign in",
		"Run pi and use /login.",
		"Other plugins",
		"Version 1.2.0",
		"Not installed",
		"Install Assistant with brew install assistant, then sign in with assistant login.",
	])
		expect([text, application.shows(`text:${text}`)]).toEqual([text, true]);
});

test("says which plugin did not load, and why", async () => {
	const application = await openPlugins();

	expect(application.shows("text:weather")).toBe(true);
	expect(application.shows("text:/^The host says: the plugin needs version 0.9.0/")).toBe(true);
});

test("opens a plugin and goes back by keyboard, which stays on what leads on", async () => {
	const application = await open("./plugins-window.tsx", DESKTOP);

	// The settings open with the keyboard on the first page.
	await application.keyboard.press("mod+,");
	for (let page = 0; page < 4; page += 1) await application.keyboard.press("down");

	// From the page in the column to the first row, and to the second one.
	await application.keyboard.press("tab");
	await application.keyboard.press("tab");
	await application.keyboard.press("enter");
	expect(isOpen(application, "Pi")).toBe(true);

	await application.keyboard.press("space");
	expect(isOpen(application, "Plugins")).toBe(true);

	await application.keyboard.press("enter");
	expect(isOpen(application, "Pi")).toBe(true);
});

test("goes back to the list with the page in the column too", async () => {
	const application = await openPlugins("Pi");
	expect(application.count("role:tab")).toBe(5);

	await application.press("role:tab[Plugins]");
	expect(isOpen(application, "Plugins")).toBe(true);
});

test("has the host look for the agents again, and shows what it finds", async () => {
	const application = await openPlugins("Assistant");

	await application.press("role:button[Look for agents again]");
	await application.waitFor("text:This version does not work with Jade");
	expect(application.shows("text:Version 0.3.0")).toBe(true);
});

test("changes a text with Return and as the field loses the keyboard, and takes it back", async () => {
	const application = await openPlugins("Claude Code");
	const value = () => application.value("label:Program");

	await replace(application, "label:Program", "claude-next");
	expect(resets(application, "Program")).toBe(0);
	await application.keyboard.press("enter");
	expect(resets(application, "Program")).toBe(1);

	await replace(application, "label:Program", "/opt/claude");
	await openAgain(application, "Claude Code");
	expect(value()).toBe("/opt/claude");

	await application.press("label:Restore the default of Program: claude");
	expect([value(), resets(application, "Program")]).toEqual(["claude", 0]);

	// The keyboard is on the button, which brings the value back and restores the default again.
	expect(application.count("label:Bring the value of Program back: /opt/claude")).toBe(1);
	await application.keyboard.press("space");
	expect([value(), resets(application, "Program")]).toEqual(["/opt/claude", 1]);
	await application.keyboard.press("space");
	expect(value()).toBe("claude");

	// Another value takes the place of the one that went away, and so does leaving the page.
	await replace(application, "label:Program", "claude-other");
	await application.keyboard.press("enter");
	await application.press("label:Restore the default of Program: claude");
	expect(application.count("label:Bring the value of Program back: claude-other")).toBe(1);
	await openAgain(application, "Claude Code");
	expect([value(), application.count("label:/^Bring the value/")]).toEqual(["claude", 0]);
});

test("keeps what the person removed in its place until they leave the page, and brings it back", async () => {
	const application = await openPlugins("Claude Code");
	const values = () => [
		application.count("label:Name"),
		application.count("text:Removed"),
		application.count("role:button[Restore the default]"),
	];
	const add = async (name: string, value: string) => {
		await application.press("role:button[Add a variable]");
		await application.type("label:Name", name);
		await application.type(`label:Value of ${name}`, value);
		await application.keyboard.press("enter");
	};

	await add("SERVICE_TOKEN", "made-up-token");
	await application.press("label:Remove SERVICE_TOKEN");
	expect(values()).toEqual([0, 1, 1]);
	expect(heard(application)).not.toContain("made-up-token");

	// The same press takes it back, with the keyboard still there.
	await application.keyboard.press("space");
	expect([...values(), application.value("label:Value of SERVICE_TOKEN")]).toEqual([1, 0, 1, "made-up-token"]);

	// Escape in another field goes back to what the host has, and leaves the removed one.
	await application.keyboard.press("space");
	await application.press("role:button[Add a variable]");
	await application.type("label:Name", "REGION");
	await application.keyboard.press("escape");
	expect(values()).toEqual([0, 1, 1]);
	await application.press("label:Bring SERVICE_TOKEN back");

	await application.press("role:button[Restore the default]");
	expect(values()).toEqual([0, 1, 0]);
	await application.press("role:button[Bring all back]");
	expect([...values(), application.value("label:Value of SERVICE_TOKEN")]).toEqual([1, 0, 1, "made-up-token"]);

	await application.press("label:Remove SERVICE_TOKEN");
	await openAgain(application, "Claude Code");
	expect(values()).toEqual([0, 0, 1]);
});

test("numbers the arguments that are left, and says when a name is taken by the time that a variable comes back", async () => {
	const application = await openPlugins("Claude Code");

	for (const text of ["--first", "--second"]) {
		await application.press("role:button[Add an argument]");

		for (const key of text) await application.keyboard.press(key);
	}

	await application.press("label:Remove argument 1");
	expect([application.value("label:Argument 1"), application.count("label:Argument 2")]).toEqual(["--second", 0]);
	await application.press("label:Bring “--first” back");
	expect([1, 2].map((position) => application.value(`label:Argument ${position}`))).toEqual(["--first", "--second"]);

	for (const value of ["one", "two"]) {
		await application.press("role:button[Add a variable]");
		await application.type("label:Name", "REGION");
		await application.type("label:Value of REGION", value);
		await application.keyboard.press("enter");

		if (value === "one") await application.press("label:Remove REGION");
	}

	await application.press("label:Bring REGION back");
	expect([application.count("label:Name"), application.shows("text:/^There is already a variable “REGION”/")]).toEqual([
		2,
		true,
	]);
});

test("keeps a program that cannot be used in its field, and says why", async () => {
	const application = await openPlugins("Claude Code");
	const problem = "text:The agent needs a program. Write one, or restore the default.";

	await application.clear("label:Program");
	await application.keyboard.press("enter");
	expect([application.shows(problem), resets(application, "Program")]).toEqual([true, 0]);

	await application.type("label:Program", "claude");
	await application.keyboard.press("enter");
	expect(application.shows(problem)).toBe(false);
});

test("goes back to the value of the host with Escape, and sends nothing", async () => {
	const application = await openPlugins("Claude Code");

	await replace(application, "label:Program", "something else");
	await application.keyboard.press("escape");
	expect([application.value("label:Program"), resets(application, "Program")]).toEqual(["claude", 0]);

	await application.keyboard.press("tab");
	expect(resets(application, "Program")).toBe(0);
});

test("picks one of the values that a setting allows", async () => {
	const application = await openPlugins("Assistant");

	await application.press("label:Permissions");
	await application.press("text:Accept");
	await openAgain(application, "Assistant");
	expect(application.shows("text:Accept")).toBe(true);

	await application.press("label:Restore the default of Permissions: Ask first");
	expect(application.shows("text:Ask first")).toBe(true);
});

test("holds a number between its limits, and takes only a whole one where the setting needs that", async () => {
	const application = await openPlugins("Assistant");
	const turns = "role:spinbutton[Turns]";
	const temperature = "role:spinbutton[Temperature]";

	expect(application.shows("text:/The host says: 300 is above the maximum 100$/")).toBe(true);

	await replace(application, turns, "1.5");
	await application.keyboard.press("enter");
	expect(application.shows("text:This setting needs a whole number.")).toBe(true);

	await replace(application, turns, "300");
	await application.keyboard.press("tab");
	expect(application.shows("text:This setting needs a whole number.")).toBe(false);
	await application.press("label:Restore the default of Temperature: 0.5");
	expect(application.count("label:Bring the value of Temperature back: 0.7")).toBe(1);
	await replace(application, temperature, "0.6");
	await openAgain(application, "Assistant");
	expect([application.value(turns), application.value(temperature)]).toEqual(["100", "0.6"]);
});

test("turns a setting off and takes it back", async () => {
	const application = await openPlugins("Assistant");
	const isOn = () => application.accessibility("role:switch[Telemetry]")?.checked === "true";
	expect(isOn()).toBe(true);

	await application.press("role:switch[Telemetry]");
	expect([isOn(), resets(application, "Telemetry")]).toEqual([false, 1]);

	await application.press("label:Restore the default of Telemetry: Off");
	expect([isOn(), resets(application, "Telemetry")]).toEqual([false, 0]);
});

test("says that it cannot change a setting of a newer host", async () => {
	const application = await openPlugins("Assistant");

	expect(application.shows("text:Color")).toBe(true);
	expect(application.shows("text:This version of Jade cannot change this setting. Update Jade.")).toBe(true);
});

test("adds arguments in their order by keyboard, with a blank in one, and takes them away", async () => {
	const application = await openPlugins("Claude Code");
	const values = () =>
		[1, 2, 3].flatMap((position) => {
			const field = `label:Argument ${position}`;

			return application.count(field) === 1 ? [application.value(field)] : [];
		});

	await application.press("role:button[Add an argument]");

	for (const key of "--add-dir") await application.keyboard.press(key);

	await application.press("role:button[Add an argument]");
	await application.type("label:Argument 2", "/Users/person/Two words");

	// Nobody fills the third one.
	await application.press("role:button[Add an argument]");
	await openAgain(application, "Claude Code");
	expect(values()).toEqual(["--add-dir", "/Users/person/Two words"]);

	await application.press("label:Remove argument 1");
	await openAgain(application, "Claude Code");
	expect(values()).toEqual(["/Users/person/Two words"]);

	await application.press("role:button[Restore the default]");
	await openAgain(application, "Claude Code");
	expect([values(), application.count("role:button[Restore the default]")]).toEqual([[], 0]);
});

test("hides the value of a variable until the person asks to see it, and again on the next visit", async () => {
	const application = await openPlugins("Claude Code");

	/** Whether the value is hidden, as its button tells. A test without a window cannot see the dots in the field. */
	const isHidden = () =>
		application.count("label:Show the value of SERVICE_TOKEN") === 1 &&
		application.count("label:Hide the value of SERVICE_TOKEN") === 0;

	await application.press("role:button[Add a variable]");
	await application.type("label:Name", "SERVICE_TOKEN");
	await application.type("label:Value of SERVICE_TOKEN", "made-up-token");
	expect(isHidden()).toBe(true);

	await openAgain(application, "Claude Code");
	expect([application.value("label:Name"), isHidden()]).toEqual(["SERVICE_TOKEN", true]);

	await application.press("label:Show the value of SERVICE_TOKEN");
	expect(isHidden()).toBe(false);
	await application.press("label:Hide the value of SERVICE_TOKEN");
	expect(isHidden()).toBe(true);

	await application.press("label:Show the value of SERVICE_TOKEN");
	await openAgain(application, "Claude Code");
	expect(isHidden()).toBe(true);
	expect(heard(application)).not.toContain("made-up-token");

	await application.press("label:Remove SERVICE_TOKEN");
	await openAgain(application, "Claude Code");
	expect(application.count("label:Name")).toBe(0);
});

test("fills two variables by keyboard alone, and keeps the first one as the keyboard leaves it", async () => {
	const application = await openPlugins("Claude Code");
	const type = async (text: string) => {
		for (const key of text) await application.keyboard.press(key);
	};

	await application.press("role:button[Add a variable]");
	await type("region");
	await application.keyboard.press("tab");
	await type("south");
	expect(application.count("role:button[Restore the default]")).toBe(0);

	// Past the buttons that show the value and take the variable away, to the one that adds another.
	for (let stop = 0; stop < 3; stop += 1) await application.keyboard.press("tab");

	await application.keyboard.press("space");
	expect(application.count("role:button[Restore the default]")).toBe(1);
	await type("account");
	expect([0, 1].map((index) => application.value(`label:Name >> nth=${index}`))).toEqual(["region", "account"]);
});

test("keeps what the person writes while the last change is on its way", async () => {
	const application = await openPlugins("Claude Code");
	await application.host.send("hold", true);

	await replace(application, "label:Program", "one");
	await application.keyboard.press("enter");
	await application.keyboard.press("2");
	expect([application.value("label:Program"), resets(application, "Program")]).toEqual(["one2", 0]);

	await application.host.send("hold", false);
	await application.waitUntil(() => resets(application, "Program") === 1);
	expect(application.value("label:Program")).toBe("one2");
});

test("sends no variable without a name, with a name that cannot be one, or with one that is there already", async () => {
	const application = await openPlugins("Claude Code");
	const names = (index: number) => `label:Name >> nth=${index}`;
	await application.press("role:button[Add a variable]");
	await application.type("label:Value of the variable without a name", "made-up");
	await application.keyboard.press("enter");
	expect(application.shows("text:Give the variable a name.")).toBe(true);

	await application.type(names(0), "A=B");
	await application.keyboard.press("enter");
	expect(application.shows("text:/^“A=B” cannot be the name/")).toBe(true);

	await replace(application, names(0), "REGION");
	await application.keyboard.press("enter");
	expect(application.count("text:/cannot be the name|Give the variable/")).toBe(0);

	await application.press("role:button[Add a variable]");
	await application.type(names(1), "REGION");
	await application.keyboard.press("enter");
	expect(application.shows("text:/^There is already a variable “REGION”/")).toBe(true);

	// Both are still there after the person left, with what is wrong. The host has only the first one.
	await openAgain(application, "Claude Code");
	expect([application.count("label:Name"), application.shows("text:/^There is already a variable “REGION”/")]).toEqual([
		2,
		true,
	]);

	await replace(application, names(1), "ZONE");
	await openAgain(application, "Claude Code");
	expect([application.count("label:Name"), application.count("text:/^There is already a variable/")]).toEqual([2, 0]);
});

test("keeps what the host refused after the person left the page, and says so on the page in front", async () => {
	const application = await openPlugins("Claude Code");
	const refused = "text:/The host says: no such program$/";
	const unsent = "text:A change was not saved. Open the plugin to see why.";
	await application.host.send("fail", { reason: "settingValueInvalid", problem: "no such program" });

	// The answer comes after the page went away.
	await application.host.send("hold", true);
	await replace(application, "label:Program", "claude-next");
	await application.press(BACK);
	expect(application.count(unsent)).toBe(0);
	await application.host.send("hold", false);
	await application.waitFor(unsent);

	await application.press("text:Claude Code");
	expect([application.value("label:Program"), application.shows(refused)]).toEqual(["claude-next", true]);

	// The answer comes while the page is there again.
	await application.host.send("hold", true);
	await replace(application, "label:Program", "claude-other");
	await openAgain(application, "Claude Code");
	expect([application.value("label:Program"), application.count(refused)]).toEqual(["claude-other", 0]);
	await application.host.send("hold", false);
	await application.waitFor(refused);

	await application.host.send("fail", undefined);
	await application.press("label:Program");
	await application.keyboard.press("enter");
	await application.waitFor("label:/^Restore the default of Program:/");
	await openAgain(application, "Claude Code");
	expect([application.value("label:Program"), application.count(refused)]).toEqual(["claude-other", 0]);
	await application.press(BACK);
	expect(application.count(unsent)).toBe(0);
});

test("keeps a variable without a name, and its value out of what screen readers hear", async () => {
	const application = await openPlugins("Claude Code");

	await application.press("role:button[Add a variable]");
	await application.type("label:Value of the variable without a name", "made-up-token");
	await application.press(BACK);
	expect(application.shows("text:A change was not saved. Open the plugin to see why.")).toBe(true);

	await application.press("text:Claude Code");
	expect(application.shows("text:Give the variable a name.")).toBe(true);
	expect(application.value("label:Value of the variable without a name")).toBe("made-up-token");
	expect(heard(application)).not.toContain("made-up-token");
});

test("shows what the configuration file sets, where it is, and no way to change it", async () => {
	const application = await openPlugins("Pi");
	const said = heard(application);

	for (const key of ["program", "arguments", "environment"])
		expect(said).toContain(`The configuration file of the host sets this, in plugins.pi.settings.${key}.`);

	expect(said).toContain("The value in the configuration file is not valid, so the setting has its default.");
	expect(said).toContain("/Users/person/Developer/Pi extensions/review.ts");
	expect(application.count("label:Program")).toBe(0);

	expect(application.texts().join()).not.toContain(SECRET);
	await application.press("label:Show the value of PI_REGION");
	expect(application.shows(`text:${SECRET}`)).toBe(true);
});

test("says why the host did not take a change, and keeps it to try again", async () => {
	const application = await openPlugins("Claude Code");
	const away = "text:Jade could not change the setting. The host is away. Try again once Jade is connected to it.";

	await application.host.send("fail", { reason: "hostAway" });
	await replace(application, "label:Program", "claude-next");
	await application.keyboard.press("enter");
	await application.waitFor(away);
	expect([application.value("label:Program"), resets(application, "Program")]).toEqual(["claude-next", 0]);

	await application.host.send("fail", undefined);
	await application.keyboard.press("enter");
	await application.waitFor(away, { state: "gone" });
	expect(resets(application, "Program")).toBe(1);
});

test("finds the plugins and their settings with the search, and never a value of a variable", async () => {
	const application = await openPlugins();
	const field = "label:Search settings";
	const found = () =>
		["General", "Appearance", "Projects", "Plugins", "Claude Code", "Pi", "Assistant"].filter(
			(page) => application.count(`role:tab[${page}]`) === 1,
		);

	for (const [words, pages] of [
		["claude", ["Plugins", "Claude Code"]],
		["variables", ["Plugins", "Claude Code", "Pi", "Assistant"]],
		["telemetry", ["Assistant"]],
		["ask first", ["Assistant"]],
		["weather", ["Plugins"]],
		[SECRET, []],
	] as const) {
		await application.type(field, words);
		expect([words, found()]).toEqual([words, [...pages]]);
		await application.clear(field);
	}

	await application.type(field, "telemetry");
	await application.keyboard.press("enter");
	expect(isOpen(application, "Assistant")).toBe(true);

	await application.keyboard.press("escape");
	expect([found(), isOpen(application, "Assistant")]).toEqual([["General", "Appearance", "Projects", "Plugins"], true]);
});

test("opens the plugins from the command center and from a link", async () => {
	const application = await open("./plugins-window.tsx", DESKTOP);

	await application.keyboard.press("mod+k");
	await application.type("Search sessions and commands", "extensions");
	await application.keyboard.press("enter");
	expect(isOpen(application, "Plugins")).toBe(true);

	await application.window("settings").pressClose();
	await application.openWithUrl("jade://settings/plugins");
	expect([isOpen(application, "Plugins"), application.window("settings").state()?.focused]).toEqual([true, true]);

	await application.openWithUrl("jade://settings/language");
	expect(isOpen(application, "General")).toBe(true);
});

test("shows the texts of the standard settings in Portuguese, and those of a plugin as they are", async () => {
	const application = await open("./plugins-window.tsx", { ...DESKTOP, locale: "pt-BR" });

	await application.openWithUrl("jade://settings/plugins");
	await application.press("text:Assistant");

	for (const text of ["Programa", "Argumentos", "Variáveis", "Telemetry"])
		expect([text, application.shows(`text:${text}`)]).toEqual([text, true]);
});

for (const platform of ["ios", "android"] as const) {
	const openPlugin = async (name: string) => {
		const application = await open("./plugins-window.tsx", { platform, width: 390, height: 844 });

		await application.openWithUrl("jade://settings/plugins");
		await application.press(`text:${name}`);

		return application;
	};

	test(`calls each plugin by what its row says on ${platform}`, async () => {
		const application = await open("./plugins-window.tsx", { platform, width: 390, height: 844 });

		await application.openWithUrl("jade://settings/plugins");
		expect(application.count("label:Claude Code, Ready")).toBe(1);
		expect(application.count("label:Pi, Needs you to sign in, Run pi and use /login.")).toBe(1);
	});

	// Only a system draws its menus, so no test here opens that of a choice.
	test(`says what each setting is set to at the end of its row on ${platform}`, async () => {
		const application = await openPlugin("Assistant");
		const middleOf = (selector: string) => {
			const { y = 0, height = 0 } = application.layout(selector) ?? {};

			return Math.round(y + height / 2);
		};

		expect(middleOf("text:Ask first")).toBe(middleOf("text:Permissions"));
		expect(middleOf("label:Temperature")).toBe(middleOf("text:Temperature"));
	});

	test(`has the arguments in rows of their own on ${platform}`, async () => {
		const application = await openPlugin("Claude Code");

		await application.press("text:Add an argument");
		await application.type("label:Argument 1", "--verbose");
		await application.press("label:Remove argument 1");
		expect(application.shows("text:--verbose")).toBe(true);
		expect(application.shows("label:Argument 1")).toBe(false);
	});
}

for (const platform of ["ios", "android"] as const)
	test(`goes back from a plugin to the list and then to the pages on ${platform}`, async () => {
		const application = await open("./plugins-window.tsx", { platform, width: 390, height: 844 });

		await application.openWithUrl("jade://settings/plugins");
		await application.press("text:Claude Code");
		expect(application.count("label:Program")).toBe(1);

		await application.back();
		expect(application.shows("text:Included with Jade")).toBe(true);

		await application.back();
		expect(application.shows("text:Appearance")).toBe(true);
	});
