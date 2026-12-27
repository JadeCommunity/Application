# Composer

The composer under the transcript takes a message and adds it to the open session. The row under it says what the session runs with, and is where the person chooses that.

Code: `application/src/components/organisms/composer`, `application/src/components/organisms/new-session`, `application/src/components/organisms/image-viewer`.

## Sub-features

- `composer-send` adds the message to the transcript, shows it, empties the field once the host took it and keeps the focus in it.
- `composer-held` sends nothing with a Return that is still held from before, such as the one that chose a session in the command center or in the list. A held Shift+Return goes on starting lines.
- `composer-lines` grows with the text up to ten lines and scrolls from there. Shift+Return starts a line, and a pasted text keeps its lines.
- `composer-compose` ends the word of an input method with Return, and sends it with the button.
- `composer-floats` lets the transcript pass behind its glass, blurred, and leaves the last message whole above it at the end.
- `composer-stop` has a button that stops the turn at the left of the two others while one runs. No button and no text moves as a turn starts or ends. Right after a message it takes no press, so that a double press on Send stops nothing. Return and Send then let the message wait, as [the page of the queue](queue.md) says.
- `composer-project` picks the project of a new session from a list with a search, no project at all, and a new project. A session that started has no project there, because it cannot change and the header shows it.
- `composer-no-project` sends without a project, also when there is none yet. The composer, the list and the command center say so, and the header has the title alone.
- `composer-model` picks the model with its agent and its effort in one press on a bar of its line, in the panel that also has the permission mode. The name alone takes the effort that the model had last. A slider changes the effort of the model that is taken. The models stand under the names of their agents, which fold. A search goes through every agent and folds nothing, and a star keeps a favorite. A session that started has the models of its own agent. A long name is cut, and a tooltip has all of it.
- `composer-model-slow` says that a model is on its way once its agent takes longer than a moment for it.
- `composer-mode` picks when the agent asks for permission, at the foot of that panel. The button always shows it with a shield, also where its name has no room. An agent without modes has none. A mode in which the agent never asks has a warning sign and says so, in the list and on the button.
- `composer-agents` says of an agent that cannot start what it needs, with the commands to copy, and has the host look for the agents again.
- `composer-last-model` starts a new session on the model used last, also after the application was closed.
- `composer-without-agents` says over the composer that no agent can start, what each one needs, and looks for them again. The person can write meanwhile. When the host has no agent at all, it leads to the plugins instead, with the entry `application/test/sessions/no-agents-at-all.tsx`.
- `composer-choices-fail` says over the conversation that a change did not happen, until the person closes that.
- `composer-width` has the text, the code, the tables and the composer between the same two edges, 720 points apart or as far as the panel lets them.
- `composer-empty` keeps Send disabled while the field has only spaces and no image waits.
- `composer-images` adds images to a message: pasted from the clipboard, as files that were copied in the Finder, dropped anywhere on the conversation or on a new session, or picked with the button in the field, at the left of Send. They wait over the text, and stay with the draft of their session. An image alone can be sent.
- `composer-images-remove` takes an image away with the button on it, or with Delete while the keyboard is on it. The keyboard goes on with the next one.
- `composer-images-refused` says beside the images what cannot be sent and what to do, before the person sends: the model takes no images or not their type, they are too large together, or a file is no image. On macOS another type becomes a PNG or a JPEG, and a large image gets smaller.
- `composer-files` opens a list over the field with an `@` at the start of a word, with the files and folders of the project by parts of their paths in any order, and what the session changed first. The arrows go through it, Return, Tab and a press take one, and Escape closes it and leaves the text. The name is a mention from then on: it goes with one Backspace, stays with the draft and in the queue, and shows in the transcript.
- `composer-commands` opens the same list with a slash that begins the message, with the commands that the agent of the session told, what each one does and what it takes. A command that is there whole goes with one Return. An agent without commands, a new session, and a path at the start of a message open nothing.
- `composer-stop-all` has "Stop all" beside the button that stops the agent, while sessions under this one go on. In a field narrower than 512 points it stands in the row under it.

## How to get to it (user POV)

- Press the field at the bottom of the panel, or in the middle of a [new session](sessions.md), type, and press the button with the arrow.
- Press Return in the field. In a new session whose text came from a link, only the button sends.
- Press the project at the left of the row under the field, or the model or the mode at its right. Tab goes there from the field, past the buttons in it. In the list of the projects, type to search, and press the arrows and Return. Escape empties the search and then closes the list.

## Driving it with verify.ts

Preconditions: a session is open. The first one of the samples has a request over its composer and a turn that runs, so the steps open another. [Requests](requests.md) has that card.

- `composer-empty` and `composer-send` with the button.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-send" --everywhere <<'STEPS'
  const prompt = label("composer.prompt.label");
  await application.press("text:Update the threat model");
  expect(application.enabled(label("composer.send"))).toBe(false);
  await shot("empty");
  await application.type(prompt, "Keep it open");
  await shot("written");
  await application.press(label("composer.send"));
  await application.waitFor("text:Keep it open");
  expect([application.value(prompt), application.count(label("composer.stop"))]).toEqual(["", 1]);
  await shot("sent");
  STEPS
  ```

- `composer-send` with Return.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-return" <<'STEPS'
  const prompt = label("composer.prompt.label");
  await application.press("text:Update the threat model");
  await application.type(prompt, "Keep it open");
  await application.keyboard.press("enter");
  expect(application.value(prompt)).toBe("");
  expect(application.count("text:Keep it open")).toBe(1);
  await application.keyboard.press("t");
  expect(application.value(prompt)).toBe("t");
  await shot("sent");
  STEPS
  ```

- `composer-lines`. The last message stays in sight as the composer grows.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-lines" --everywhere <<'STEPS'
  const prompt = label("composer.prompt.label");
  const height = () => application.layout(prompt).height;
  await application.press("text:Update the threat model");
  const line = 20;
  const one = height();
  await application.press(prompt);
  for (const key of ["a", "shift+enter", "b"]) await application.keyboard.press(key);
  expect([application.value(prompt), height()]).toEqual(["a\nb", one + line]);
  await application.paste(prompt, { text: "\n1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n11\n12" });
  await application.wait(300);
  expect(height()).toBe(one + 9 * line);
  await shot("ten-lines");
  STEPS
  ```

- `composer-compose`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-compose" <<'STEPS'
  const prompt = label("composer.prompt.label");
  await application.press("text:Update the threat model");
  await application.type(prompt, "abc");
  await application.compose(prompt, "hao");
  await application.press(label("composer.send"));
  await application.waitUntil(() => application.value(prompt) === "");
  expect(application.shows("abchao")).toBe(true);
  await application.compose(prompt, "ni");
  await application.keyboard.press("enter");
  expect(application.value(prompt)).toBe("ni");
  STEPS
  ```

- `composer-floats` and `composer-width`. Look at what passes behind in each picture, and at both edges of the text, the code, the table and the composer.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-floats" --everywhere --entry application/test/conversations.tsx <<'STEPS'
  await shot("end");
  await application.scroll("id:transcript", -150);
  await shot("text");
  await application.press("text:Rich answer >> nth=0");
  await application.setViewport(1200, 480);
  await application.scroll("id:transcript", -300);
  await shot("table");
  const sides = (selector) => { const { x, width } = application.layout(selector); return [x, x + width]; };
  expect(sides("text:/^A paragraph after them/")).toEqual(sides("id:composer"));
  STEPS
  ```

- `composer-stop`. The places of the other buttons and of the text stay through the stop, and so does the text.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-stop" --everywhere <<'STEPS'
  const prompt = label("composer.prompt.label");
  const places = () => ["id:send", label("images.add"), prompt].map((selector) => application.layout(selector)?.x);
  await application.press("text:Run plugins in JavaScript");
  await application.type(prompt, "The next one");
  await shot("working");
  const before = places();
  await application.press(label("composer.stop"));
  await application.waitFor(label("composer.stop"), { state: "gone" });
  expect([application.value(prompt), ...places()]).toEqual(["The next one", ...before]);
  await shot("stopped");
  STEPS
  ```

- `composer-project` and `composer-no-project`, by keyboard. Each list stays inside the window, also with `--size 720x480`, where it opens over the composer.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-project" --everywhere <<'STEPS'
  const press = async (...keys) => { for (const key of keys) await application.keyboard.press(key); };
  const list = async () => { await press("tab", "tab", "space"); await application.waitFor(label("projectPicker.search")); await application.wait(300); };
  await application.press(label("sessionList.newSession"));
  await list();
  await shot("projects");
  await press("z", "z");
  await application.waitFor(`text:${t("projectPicker.notFound").replace("%{search}", "zz")}`);
  await shot("not-found");
  await press("backspace", "backspace", "p", "l", "u", "g", "enter");
  expect(application.shows(label("projectPicker.label").replace("%{project}", "Plugins"))).toBe(true);
  await shot("picked");
  await list();
  await press("down", "down", "enter", "g", "o", "enter");
  await application.waitFor("text:go");
  await application.waitUntil(() => !application.shows("id:projectPicker"));
  await shot("without-project");
  STEPS
  ```

- `composer-no-project` for a person who has no project and no session.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-first" --everywhere --entry application/test/without-sessions.tsx <<'STEPS'
  await shot("first");
  await application.press("id:projectPicker");
  await application.waitFor(`text:${t("projectPicker.empty")}`);
  await application.wait(300);
  await shot("no-projects");
  STEPS
  ```

- `composer-model` and `composer-mode`. Pi has no modes, and the panel says so.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-choices" --everywhere <<'STEPS'
  await application.press(label("sessionList.newSession"));
  await application.press("id:agentPicker");
  await application.wait(400);
  await shot("models");
  await application.hover("text:Sonnet 5.5");
  await application.hover("id:model-claude-code/sonnet >> id:bar-0");
  await shot("bar");
  await application.press("id:model-claude-code/sonnet >> id:bar-0");
  await application.waitFor("text:· Low");
  await application.press("text:Haiku 5.5");
  await application.waitFor(`text:${t("modelPicker.withoutEffort")}`);
  await shot("no-effort");
  await application.press("id:group-pi");
  await application.press("text:GPT-5.5");
  expect(application.count("id:modes")).toBe(0);
  await application.press("text:Opus 5.5");
  await application.press("id:modes");
  await application.wait(400);
  expect(application.count(`text:${t("modePicker.unrestricted")}`)).toBe(1);
  await shot("modes");
  await application.press("role:menuitemradio[Plan]");
  expect(application.count("text:Plan")).toBe(2);
  STEPS
  ```

- `composer-model-slow`. The entry holds its answers with `hold`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-model-slow" --everywhere --entry application/test/sessions/controls.tsx <<'STEPS'
  await application.press("text:Update the threat model");
  await application.host.send("hold", true);
  await application.press("id:agentPicker");
  await application.press("text:Sonnet 5.5");
  await application.waitFor(`text:${t("agentPicker.changing")}`);
  await shot("changing");
  await application.host.send("hold", false);
  await application.waitFor(`text:${t("agentPicker.changing")}`, { state: "gone" });
  await shot("changed");
  STEPS
  ```

- `composer-without-agents`. In the entry the person signs in to Pi before the host looks again. Run it with `--size 720x480` too, where the notice scrolls with the composer.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-without-agents" --everywhere --entry application/test/sessions/without-agents.tsx <<'STEPS'
  await shot("none");
  await application.press(`role:button[${t("agent.refresh")}]`);
  await application.waitFor("id:noAgent", { state: "gone" });
  await shot("found");
  STEPS
  ```

- `composer-choices-fail`. The entry stops taking what the person asks for with `failing`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-choices-fail" --everywhere --entry application/test/sessions/controls.tsx <<'STEPS'
  await application.press("text:Update the threat model");
  await application.host.send("failing", { reason: "hostAway" });
  await application.press("id:agentPicker");
  await application.press("id:modes");
  await application.press("role:menuitemradio[Plan]");
  const failure = t("failures.message", { failure: t("failures.options.mode"), reason: t("failures.reasons.hostAway") });
  await application.waitFor(`text:${failure}`);
  await shot("failed");
  await application.keyboard.press("escape");
  await application.press(label("failures.close"));
  expect(application.shows(`text:${failure}`)).toBe(false);
  STEPS
  ```

- `composer-agents`. In the entry the person signs in to the last agent before the host looks again.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-agents" --everywhere --entry application/test/sessions/controls.tsx <<'STEPS'
  await application.press(label("sessionList.newSession"));
  await application.press("id:agentPicker");
  await application.press("id:group-codex");
  await application.wait(400);
  await shot("needs");
  await application.press(`role:button[${t("agent.refresh")}]`);
  await application.waitUntil(() => application.enabled("id:model-codex/gpt-5.5-codex"));
  expect(application.count(`role:button[${t("agent.refresh")}]`)).toBe(0);
  await shot("ready");
  STEPS
  ```

- `composer-model`, with a long name. The entry has a session whose model has one.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-model" --entry application/test/conversations.tsx <<'STEPS'
  await application.press("text:Long names >> nth=0");
  await application.setViewport(720, 480);
  await application.drag(label("sidebar.resize"), { x: 200 });
  const model = "text:Claude Opus 5.5 with a million tokens of context";
  expect(application.layout(model)).toMatchObject({ clipped: false });
  await application.hover(model);
  await application.waitUntil(() => application.texts().some((text) => text.endsWith("a million tokens of context, Extra high, Ask")));
  await shot("model");
  STEPS
  ```

- `composer-images`, `composer-images-remove` and `composer-images-refused`. In the entry the button brings three drawings in the place of files that a person picks, and "Haiku 5.5" takes no images. Run it with `--size 720x480` too.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-images" --everywhere --entry application/test/sessions/images.tsx <<'STEPS'
  const desktop = "file:///Users/person/Desktop";
  await application.press("text:Compare the pictures");
  await application.press(label("images.add"));
  await application.paste(label("composer.prompt.label"), { text: "Chart.png", uris: [`${desktop}/Chart.png`] });
  expect([application.count("id:draftImage"), application.value(label("composer.prompt.label"))]).toEqual([4, ""]);
  await shot("waiting");
  await application.press("text:A model without images");
  await application.dropFiles("id:transcript", [`${desktop}/Hills.jpg`, `${desktop}/notes.txt`]);
  expect(application.enabled(label("composer.send"))).toBe(false);
  await shot("not-taken");
  await application.press("id:agentPicker");
  await application.press("text:Opus 5.5");
  await application.keyboard.press("escape");
  await application.press(label("composer.send"));
  await application.waitFor("id:messageImage");
  await shot("sent");
  STEPS
  ```

- `composer-files`. Look at the marks under the names in `long`, where the field scrolls.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-files" --size 728x640 <<'STEPS'
  const prompt = label("composer.prompt.label");
  await application.press("text:Run plugins in JavaScript");
  await application.type(prompt, "Look at @");
  await application.waitFor("text:lib.rs");
  await shot("start");
  await application.type(prompt, "runner engine");
  await application.waitFor("text:engine.rs");
  await application.keyboard.press("down");
  await shot("found");
  await application.keyboard.press("enter");
  expect(application.value(prompt)).toBe("Look at @engine test.rs ");
  await application.keyboard.press("backspace");
  await application.keyboard.press("backspace");
  expect(application.value(prompt)).toBe("Look at ");
  for (let line = 0; line < 12; line += 1) await application.keyboard.press("shift+enter");
  await application.type(prompt, "and @lib");
  await application.waitFor("text:lib.rs");
  await application.keyboard.press("tab");
  await shot("long");
  await application.keyboard.press("enter");
  await application.waitUntil(() => application.value(prompt) === "");
  await shot("queued");
  STEPS
  ```

- `composer-commands`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-commands" --size 728x640 <<'STEPS'
  const prompt = label("composer.prompt.label");
  await application.press("text:Run plugins in JavaScript");
  await application.type(prompt, "/");
  await application.waitFor("text:/review");
  await shot("start");
  await application.type(prompt, "rel");
  await application.waitFor("text:/review", { state: "gone" });
  await application.keyboard.press("enter");
  expect(application.value(prompt)).toBe("/release-notes ");
  await shot("taken");
  STEPS
  ```

## Gotchas

- Over a conversation, the field is glass. A picture taken while the screen is locked shows its edge only at the corners, and the screen shows all of it.
- With the samples only the drawings of `application/src/sessions/pictures.ts` can be added, by their names, and nothing is converted. For the real files, drive `main.tsx` with a host, as [the page of the host](host.md) says.
- No step can press the dialog of the system, nor drag a file over the window: `dropFiles` drops it at once, so the sign over the conversation shows in no picture.

- "New project" adds one of two samples without asking for a folder. With a host it opens the dialog of the system, which no step can press.
- A press within half a second of a message does not stop its turn. Wait before you press Stop.
- macOS draws an open list in a window of its own. `shot` has the part of it that is inside the main window, and the list keeps to that.
- While the field holds a text, `text:` also matches the field. Check that the field is empty before you count the message.
- `submit` stands for the Return of a keyboard on the screen, which a desktop ignores. Press `enter` instead.
- No step holds a key, so `composer-held` has no recipe. T-0139 proved it with a library in the AppKit host that posted the repeats of macOS. Try it by hand: leave a text in a session, open another, and hold Return on the first one in the command center.
- `compose` stands in for an input method. Nobody has tried a real one.
- No agent answers. The sessions are samples until `jade-client` exists.
