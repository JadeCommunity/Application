import type { Session } from "../../src/sessions/session";
import type { SessionDeletion } from "jade-client";
import type { App, OpenOptions } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

import { sessionMenuActions, systemMenuItems } from "../../src/components/molecules/session-menu";
import { covers, deletionOf } from "../../src/sessions/deletion";
import { sessions } from "../../src/sessions/fixtures";

const WINDOW = { platform: "macos", width: 1200, height: 780 } as const;
const PHONE = { platform: "android", width: 393, height: 852 } as const;

const QUIET = "text:Update the threat model >> nth=0";
const LEAD = "text:Rewrite the queue >> nth=0";
const DELETE = "Delete the session…";

const STAYS =
	"Your files and worktrees stay as they are, and so does the history that the agent keeps on the computer.";

/** Opens the window, where the person gives `answer` to each question. */
async function openDeleting(answer: string, options: OpenOptions = WINDOW): Promise<App> {
	const application = await open("./deleting.tsx", options);

	application.onDialog(() => answer);

	return application;
}

async function runCommand(application: App, name: string) {
	await application.keyboard.press("mod+k");
	await application.press(`role:option[${name}]`);
}

async function chooseInMenu(application: App, row: string, name: string) {
	await application.rightClick(row);
	await application.press(`role:menuitem[${name}]`);
}

describe("the question", () => {
	for (const { name, row, message } of [
		{ name: "a session that rests", row: QUIET, message: `Its conversation is deleted for good.\n\n${STAYS}` },
		{
			name: "one that works with others under it, at every level",
			row: LEAD,
			message: [
				"Its conversation is deleted for good.",
				"Its agent has not finished, and it stops now.",
				"The 3 sessions under it go too.",
				`The agents of 2 of them have not finished, and they stop now.\n\n${STAYS}`,
			].join(" "),
		},
		{
			name: "one with a queue that is not open",
			row: "text:Name the repositories >> nth=0",
			message: `Its conversation and the messages in its queue are deleted for good.\n\n${STAYS}`,
		},
	])
		test(`says what goes with ${name}, and what stays`, async () => {
			const application = await openDeleting("Cancel");

			await chooseInMenu(application, row, DELETE);
			expect(application.dialogs().map((dialog) => dialog.message)).toEqual([message]);
			expect(application.count(row)).toBe(1);
		});

	test("names the session, and offers to keep it first", async () => {
		const application = await openDeleting("Cancel");

		await chooseInMenu(application, QUIET, DELETE);
		expect(application.dialogs().at(0)).toMatchObject({
			title: "Delete “Update the threat model”?",
			buttons: ["Cancel", "Delete"],
		});
	});

	test("says that a text goes which was not sent", async () => {
		const application = await openDeleting("Cancel");

		await application.press(QUIET);
		await application.type("label:Prompt", "Not sent");
		await runCommand(application, DELETE);
		expect(application.dialogs().at(0)?.message).toContain("What you wrote there and did not send goes too.");
	});

	test("speaks Portuguese", async () => {
		const application = await openDeleting("Cancelar", { ...WINDOW, locale: "pt-BR" });

		await chooseInMenu(application, LEAD, "Excluir a sessão…");
		expect(application.dialogs().at(0)).toMatchObject({
			title: "Excluir “Rewrite the queue”?",
			message: [
				"A conversa é excluída para sempre. O agente não terminou e para agora.",
				"As 3 sessões abaixo dela também são excluídas. Os agentes de 2 delas não terminaram e param agora.\n\n",
			]
				.join(" ")
				.concat(
					"Seus arquivos e worktrees ficam como estão, e o histórico que o agente guarda no computador também fica.",
				),
		});
	});
});

describe("a session that the person deletes", () => {
	test("goes from the list, and what the window opens with takes its place", async () => {
		const application = await openDeleting("Delete");

		await application.press(QUIET);
		await runCommand(application, DELETE);

		expect(application.count("text:Update the threat model")).toBe(0);
		expect(application.shows("text:Rewrite the queue is on its way.")).toBe(true);
	});

	test("takes all under it, also the one that is open", async () => {
		const application = await openDeleting("Delete");

		await application.press("text:The queue in the host >> nth=0");
		await chooseInMenu(application, LEAD, DELETE);

		for (const title of [
			"Rewrite the queue",
			"The queue in the host",
			"The queue on the screen",
			"The tests of the queue",
		])
			expect(application.count(`text:${title}`)).toBe(0);

		expect(application.shows("text:Update the threat model is on its way.")).toBe(true);
	});

	test("leaves what is open where it is when another one goes", async () => {
		const application = await openDeleting("Delete");

		await application.press("text:Read the logs >> nth=0");
		await chooseInMenu(application, QUIET, DELETE);

		expect(application.count("text:Update the threat model")).toBe(0);
		expect(application.shows("text:Read the logs is on its way.")).toBe(true);
	});

	test("stays when the host does not do it, and the window says why", async () => {
		const application = await openDeleting("Delete");

		await application.press(QUIET);
		await application.host.send("failing", { reason: "settledInstead" });
		await runCommand(application, DELETE);

		expect(application.shows("text:Update the threat model is on its way.")).toBe(true);
		expect(
			application.shows(
				"text:Jade could not delete the session. This host is too old for that and settled the session. Its conversation is still there.",
			),
		).toBe(true);
	});
});

test("says that the open session was deleted on another device, and offers another one", async () => {
	const application = await openDeleting("Delete");

	await application.press(QUIET);
	await application.host.send("removeElsewhere", "quiet");

	expect(application.shows("text:“Update the threat model” was deleted")).toBe(true);
	expect(application.shows("id:composer")).toBe(false);
	expect(application.dialogs()).toEqual([]);

	await application.press("id:emptyState >> label:New session");
	expect(application.shows("id:composer")).toBe(true);
});

describe("on a phone", () => {
	/** How far the finger goes, in points: enough to show the button, and more than half of the row. */
	const SHORT = { x: -80 };
	const LONG = { x: -300 };

	/** Until every spring rests. */
	const REST = 1500;

	const openRow = async (row: string, way: { x: number }) => {
		const application = await openDeleting("Delete", PHONE);

		await application.drag(row, way);
		await application.wait(REST);

		return application;
	};

	const isListed = (application: App, title: string) => application.count(`text:${title}`) > 0;

	test("a long swipe settles a session, whose row goes at once, and one more brings it back", async () => {
		const application = await openRow(QUIET, LONG);

		expect(isListed(application, "Update the threat model")).toBe(false);

		await application.press("label:Settled 2");
		await application.wait(REST);
		expect(isListed(application, "Update the threat model")).toBe(true);

		await application.drag(QUIET, LONG);
		await application.wait(REST);
		expect(application.shows("label:Settled 1")).toBe(true);
		expect(application.dialogs()).toEqual([]);
	});

	test("a short swipe shows the button, a press on the row only closes it, and the next one opens the session", async () => {
		const application = await openRow(QUIET, SHORT);
		const isInFront = () => application.shows("text:Update the threat model is on its way.");

		await application.press("text:Read the logs >> nth=0");
		await application.wait(REST);
		expect(application.shows("text:Read the logs is on its way.")).toBe(false);

		await application.press(QUIET);
		expect(isInFront()).toBe(true);
	});

	test("the button behind the row settles the session", async () => {
		const application = await openRow(QUIET, SHORT);

		// The row of the session is the second one.
		await application.press("id:swipedSettling >> nth=1");
		await application.wait(REST);
		expect(application.shows("label:Settled 2")).toBe(true);
	});

	test("a session that works keeps its row, and settles when its turn ends", async () => {
		const application = await openRow(LEAD, LONG);

		expect(application.count("id:settlingMark")).toBe(1);
		expect(application.layout(LEAD)?.x).toBeGreaterThanOrEqual(0);
	});

	test("the list says why a session was not settled", async () => {
		const application = await openDeleting("Delete", PHONE);

		await application.host.send("failing", { reason: "hostAway" });
		await application.drag(QUIET, LONG);
		await application.wait(REST);

		expect(isListed(application, "Update the threat model")).toBe(true);
		expect(
			application.shows(
				"text:Jade could not settle the session. The host is away. Try again once Jade is connected to it.",
			),
		).toBe(true);
	});
});

test("the menu of the system has what the person can do now, with the deletion apart and in red", () => {
	const [session] = sessions;
	const act = { onSettling: () => {}, onDelete: () => {} };
	const items = (changes: Partial<Session>) =>
		systemMenuItems(sessionMenuActions({ ...session, ...changes }, act)).map((group) =>
			group.items?.map(({ icon, destructive }) => [icon, destructive]),
		);

	expect(items({ state: "active" })).toEqual([[["checkmark", false]], [["trash", true]]]);
	expect(items({ state: "settled" })).toEqual([[["arrow.uturn.backward", false]], [["trash", true]]]);

	// The host is away.
	expect(items({ keepsState: true })).toEqual([]);
});

test("counts all under a session whatever state it has, and agrees as a host does", () => {
	const [example] = sessions;
	const data = [
		{ ...example, identifier: "top", state: "active" as const },
		{ ...example, identifier: "settled", state: "settled" as const, parent: "top" },
		{ ...example, identifier: "waits", state: "waiting" as const, parent: "settled" },
		{ ...example, identifier: "beside", state: "working" as const },
	];

	const deletion: SessionDeletion = { works: false, started: 2, startedWorking: 1 };

	expect(deletionOf(data, "top")).toEqual(deletion);
	expect(deletionOf(data, "waits")).toEqual({ works: true, started: 0, startedWorking: 0 });
	expect(covers(deletion, { ...deletion, startedWorking: 0 })).toBe(true);
	expect(covers(deletion, { ...deletion, works: true })).toBe(false);
	expect(covers(deletion, { ...deletion, started: 3 })).toBe(false);
});
