import type { App, OpenOptions } from "nsh/test";

import { describe, expect, open, test } from "nsh/test";

/** The images of a message: adding them, what cannot be sent, seeing them in the conversation, and one of them large. */

const ENTRY = "./images.tsx";
const WINDOW: OpenOptions = { platform: "macos", width: 1200, height: 780 };
const SMALLEST: OpenOptions = { ...WINDOW, width: 720, height: 480 };

const WINDOW_FILE = "file:///Users/person/Desktop/Screenshot.png";
const CHART_FILE = "file:///Users/person/Desktop/Chart.png";
const TEXT_FILE = "file:///Users/person/Desktop/notes.txt";

const DRAFT = "id:draftImage";
const PROMPT = "label:Prompt";
const HAIKU = "Haiku 5.5 does not take images. Choose another model, or remove them.";

const calls = (application: App) => application.texts("id:calls").join("");
const sent = (application: App) => calls(application).match(/send [^,]*/g) ?? [];

async function openSession(title: string, options = WINDOW): Promise<App> {
	const application = await open(ENTRY, options);

	await application.press(`text:${title}`);

	return application;
}

describe("adding", () => {
	test("takes the files of the Finder that are pasted, and not their names", async () => {
		const application = await openSession("Many pictures");

		await application.paste(PROMPT, { text: "Screenshot.png", uris: [WINDOW_FILE, CHART_FILE] });

		expect(application.count(DRAFT)).toBe(2);
		expect(application.value(PROMPT)).toBe("");
		expect(application.shows("label:Screenshot.png, 1 of 2")).toBe(true);
	});

	test("pastes a text as a text, also one that comes with a picture of it", async () => {
		const application = await openSession("Many pictures");
		const picture = new URL("./pixel.png", import.meta.url).href;

		await application.paste(PROMPT, { text: "A text" });
		await application.paste(PROMPT, { text: " of a table", html: "<td>of a table</td>", files: [picture] });

		expect(application.value(PROMPT)).toBe("A text of a table");
		expect(application.shows(DRAFT)).toBe(false);
	});

	test("takes a picture of the clipboard, also one with its address", async () => {
		const application = await openSession("Many pictures");
		const picture = new URL("./pixel.png", import.meta.url).href;

		await application.paste(PROMPT, { files: [picture] });
		await application.paste(PROMPT, { text: "https://example.com/pixel.png", files: [picture] });
		await application.waitUntil(() => application.count(DRAFT) === 2);

		// It has no name, so it has its place.
		expect(application.shows("label:Image 2 of 2")).toBe(true);
		expect(application.value(PROMPT)).toBe("");
	});

	test("takes files that are dropped on a conversation and on a new session", async () => {
		const application = await openSession("Many pictures");

		await application.dropFiles("id:transcript", [WINDOW_FILE, CHART_FILE]);
		expect(application.count(DRAFT)).toBe(2);

		await application.press("label:New session");
		expect(application.shows(DRAFT)).toBe(false);

		await application.dropFiles("id:imageDropArea", [CHART_FILE]);
		expect(application.count(DRAFT)).toBe(1);
	});

	test("says what is no image, and that a link has no file, until the person closes it", async () => {
		const application = await openSession("Many pictures");

		await application.dropFiles("id:transcript", [TEXT_FILE, CHART_FILE]);
		expect(application.shows("text:notes.txt is not an image that Jade knows.")).toBe(true);
		expect(application.count(DRAFT)).toBe(1);

		await application.dropFiles("id:transcript", ["https://example.com/picture.png"]);
		expect(application.texts("id:refusedImages").join("")).toContain("link to an image");

		await application.press("id:refusedImages >> label:Close");
		expect(application.shows("id:refusedImages")).toBe(false);
		expect(application.count(DRAFT)).toBe(1);
	});

	test("opens the dialog of the system from the field, which Tab reaches between the text and the button that sends", async () => {
		const application = await openSession("Many pictures");

		await application.type(PROMPT, "Look");
		await application.keyboard.press("tab");
		await application.keyboard.press("space");
		expect(application.count(DRAFT)).toBe(3);

		// The caret is in the text again.
		await application.keyboard.press("tab");
		await application.keyboard.press("tab");
		await application.keyboard.press("space");
		expect(sent(application)).toEqual(["send Look with Screenshot.png Chart.png Hills.jpg"]);
	});

	for (const [size, options] of [
		["a large window", WINDOW],
		["the smallest one", SMALLEST],
	] as const)
		test(`keeps its button beside the one that sends, on the last line of the field, in ${size}`, async () => {
			const application = await openSession("Compare the pictures", options);

			const expectBeside = (label: string) => {
				const [add, send, field] = ["label:Add images", `label:${label}`, "id:composer"].map((selector) => {
					const place = application.layout(selector);

					if (!place) throw new Error(`${selector} is not there`);

					return place;
				});

				expect([add.y, add.height, send.x - (add.x + add.width)]).toEqual([send.y, send.height, 4]);
				expect(field.y + field.height - (send.y + send.height)).toBe(13);
				expect(field.x + field.width - (send.x + send.width)).toBe(13);
			};

			const left = application.layout(PROMPT)?.x;
			expectBeside("Send");

			await application.paste(PROMPT, { text: "A line\n".repeat(30) });
			expectBeside("Send");
			await application.press("label:Add images");
			expectBeside("Send");
			expect(application.layout(PROMPT)?.x).toBe(left);

			await application.press("label:Send");
			expectBeside("Send when the agent is done");

			await application.press("label:New session");
			expectBeside("Send");
		});
});

describe("waiting", () => {
	test("keeps the images with the draft of their session", async () => {
		const application = await openSession("Many pictures");

		await application.paste(PROMPT, { uris: [WINDOW_FILE] });
		await application.press("text:Compare the pictures");
		expect(application.shows(DRAFT)).toBe(false);
		expect(application.shows("label:/Many pictures.*Message not sent/")).toBe(true);

		await application.press("text:Many pictures");
		expect(application.count(DRAFT)).toBe(1);
	});

	test("sends an image alone, and the text and the images that wait together", async () => {
		const application = await openSession("Compare the pictures");

		expect(application.enabled("label:Send")).toBe(false);
		await application.paste(PROMPT, { uris: [WINDOW_FILE] });
		expect(application.enabled("label:Send")).toBe(true);
		await application.press("label:Send");

		expect(sent(application)).toEqual(["send  with Screenshot.png"]);
		expect(application.shows(DRAFT)).toBe(false);
	});

	test("lets go of what was not added once the message goes", async () => {
		const application = await openSession("Compare the pictures");

		await application.dropFiles("id:transcript", [WINDOW_FILE, TEXT_FILE]);
		expect(application.shows("id:refusedImages")).toBe(true);
		await application.press("label:Send");

		expect(application.shows("id:refusedImages")).toBe(false);
	});

	test("keeps the images and the text when the host does not take them", async () => {
		const application = await openSession("Compare the pictures");

		await application.type(PROMPT, "What is this?");
		await application.paste(PROMPT, { uris: [WINDOW_FILE] });
		await application.host.send("failing", { reason: "imageInvalid", position: 0 });
		await application.press("label:Send");

		expect(application.shows("text:/Image 1 is damaged/")).toBe(true);
		expect(application.count(DRAFT)).toBe(1);
		expect(application.value(PROMPT)).toBe("What is this?");
	});

	test("starts a new session with an image alone", async () => {
		const application = await openSession("Compare the pictures");

		await application.press("label:New session");
		await application.paste(PROMPT, { uris: [CHART_FILE] });
		await application.press("label:Send");

		expect(sent(application)).toEqual(["send  with Chart.png"]);
		await application.waitFor("id:transcript >> label:Image");
		expect(application.shows(DRAFT)).toBe(false);
	});

	test("comes back to a new session that has only an image", async () => {
		const application = await openSession("Compare the pictures");

		await application.press("label:New session");
		await application.paste(PROMPT, { uris: [CHART_FILE] });
		await application.press("text:Many pictures");
		await application.press("label:/^Image, Message not sent/");

		expect(application.count(DRAFT)).toBe(1);
	});

	test("removes an image with a press, and with the keyboard, which goes on with the next one", async () => {
		const application = await openSession("Many pictures");

		await application.press("label:Add images");
		await application.press("label:Remove Screenshot.png, 1 of 3");
		expect(application.count(DRAFT)).toBe(2);

		// From the text back to the button of the last image, and to the image itself.
		await application.press(PROMPT);
		await application.keyboard.press("shift+tab");
		await application.keyboard.press("shift+tab");
		await application.keyboard.press("backspace");
		expect(application.shows("label:Chart.png")).toBe(true);
		expect(application.count(DRAFT)).toBe(1);

		await application.keyboard.press("space");
		expect(application.shows(DRAFT)).toBe(false);

		await application.keyboard.press("a");
		expect(application.value(PROMPT)).toBe("a");
	});
});

describe("not taken", () => {
	test("says beside the images that the model takes none, and sends nothing until that changes", async () => {
		const application = await openSession("A model without images");

		await application.paste(PROMPT, { uris: [WINDOW_FILE] });
		expect(application.shows(`text:${HAIKU}`)).toBe(true);

		await application.type(PROMPT, "What is this?");
		expect(application.enabled("label:Send")).toBe(false);
		await application.submit(PROMPT);
		expect(sent(application)).toEqual([]);

		await application.press("id:modelPicker");
		await application.press("text:Opus 5.5");
		expect(application.shows("id:imagesProblem")).toBe(false);
		expect(application.enabled("label:Send")).toBe(true);
	});

	test("names a type that the model does not take and that this computer does not convert", async () => {
		const application = await openSession("A model without images");

		await application.press("id:modelPicker");
		await application.press("text:Narrow 1");
		await application.paste(PROMPT, { uris: [WINDOW_FILE] });

		expect(application.texts("id:imagesProblem").join("")).toContain("Narrow 1 does not take images of the type PNG.");
	});

	test("says when the images are too large together", async () => {
		const application = await openSession("Many pictures");

		await application.host.send("fits", false);
		await application.paste(PROMPT, { uris: [WINDOW_FILE, CHART_FILE] });

		expect(application.texts("id:imagesProblem").join("")).toContain("too large together");
		expect(application.enabled("label:Send")).toBe(false);
	});
});

describe("seeing", () => {
	test("reserves the room of each image before its bytes are there", async () => {
		const application = await open(ENTRY, WINDOW);

		await application.host.send("hold", true);
		await application.press("text:Compare the pictures");

		// The last one is alone in its message, and is upright.
		expect(application.layout("label:Image >> nth=1")).toMatchObject({ width: 165, height: 220 });

		// A small one keeps a place to press, and a wide one ends at a limit.
		expect(application.layout("label:Image 3 of 4")).toMatchObject({ width: 200, height: 112 });
		expect(application.layout("label:Image 4 of 4")).toMatchObject({ width: 72, height: 112 });
	});

	test("reads only the images in sight", async () => {
		const application = await open(ENTRY, WINDOW);
		const count = () => (calls(application).match(/read /g) ?? []).length;
		const before = count();

		await application.press("text:Many pictures");

		// The session has 60 of them, and the window shows about 3.
		expect(count() - before).toBeGreaterThan(0);
		expect(count() - before).toBeLessThan(20);
	});

	test("says that an image did not come, and tries again with a press", async () => {
		const application = await open(ENTRY, WINDOW);

		await application.host.send("failing", { reason: "imageNotFound" });
		await application.press("text:Many pictures");
		await application.press("text:Compare the pictures");
		await application.host.send("failing", false);

		// Only an icon stands in the place of the image, so the pointer gets the reason.
		await application.hover("label:Image 1 of 4 did not load. Press to try again.");
		await application.waitFor("text:Image 1 of 4 did not load. Press to try again.");
		await application.press("label:Image 1 of 4 did not load. Press to try again.");

		expect(application.shows("label:Image 1 of 4")).toBe(true);
		expect(application.shows("label:Image 2 of 4 did not load. Press to try again.")).toBe(true);
		expect(application.count("text:/did not load/")).toBe(0);

		await application.hover("label:Image 1 of 4");
		await application.wait(1200);
		expect(application.count("text:Image 1 of 4")).toBe(0);
	});

	test("copies and saves an image from its menu", async () => {
		const application = await openSession("Compare the pictures");

		await application.rightClick("label:Image 1 of 4");
		await application.press("text:Copy");
		await application.rightClick("label:Image 2 of 4");
		await application.press("text:Save as…");

		expect(calls(application)).toContain("copy Chart.png, save Hills.jpg as Image 2");
	});
});

describe("the large view", () => {
	const openFirst = async () => {
		const application = await openSession("Compare the pictures");
		await application.press("label:Image 1 of 4");

		return application;
	};

	test("goes to the others with the arrows and with its buttons, and stops at both ends", async () => {
		const application = await openFirst();
		const place = () => application.texts("id:imageViewer").join("");

		await application.keyboard.press("left");
		expect(place()).toContain("Image 1 of 4");
		await application.keyboard.press("right");
		await application.press("label:Next image");
		expect(place()).toContain("Image 3 of 4");
		await application.keyboard.press("right");
		await application.keyboard.press("right");
		expect(place()).toContain("Image 4 of 4");
		expect(application.enabled("label:Next image")).toBe(false);
	});

	test("closes with Escape, with its button and with a press beside the image", async () => {
		const application = await openFirst();

		await application.keyboard.press("escape");
		expect(application.shows("id:imageViewer")).toBe(false);

		await application.press("label:Image 1 of 4");
		await application.press("id:largeImage");
		expect(application.shows("id:imageViewer")).toBe(true);
		await application.press("id:imageViewer >> label:Close");
		expect(application.shows("id:imageViewer")).toBe(false);

		await application.press("label:Image 1 of 4");
		await application.press("id:imageStage", { position: { x: 300, y: 20 } });
		expect(application.shows("id:imageViewer")).toBe(false);

		// The caret is in the composer again.
		await application.keyboard.press("a");
		expect(application.value(PROMPT)).toBe("a");
	});

	test("shows an image that waits in the composer", async () => {
		const application = await openSession("Many pictures");

		await application.press("label:Add images");
		await application.press("label:Chart.png, 2 of 3");

		expect(application.texts("id:imageViewer").join("")).toContain("Chart.png, 2 of 3");
	});

	test("keeps an image and its buttons inside the smallest window", async () => {
		const application = await openSession("Compare the pictures", SMALLEST);

		await application.press("label:Image >> nth=1");

		const image = application.layout("id:largeImage");
		expect((image?.y ?? 0) >= 0 && (image?.y ?? 0) + (image?.height ?? 0) <= 480).toBe(true);
		expect(application.layout("id:imageViewer >> label:Close")?.clipped).toBe(false);
	});
});

test("speaks Portuguese", async () => {
	const application = await openSession("A model without images", { ...WINDOW, locale: "pt-BR" });

	await application.paste("label:Prompt", { uris: [WINDOW_FILE, TEXT_FILE] });

	expect(application.texts("id:imagesProblem").join("")).toContain("Haiku 5.5 não aceita imagens.");
	expect(application.texts("id:refusedImages").join("")).toContain("notes.txt não é uma imagem");
});
