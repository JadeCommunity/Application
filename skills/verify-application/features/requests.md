# Requests

What the agent asks is a card on the top edge of the composer: a permission, or a question with one option, several, yes or no, or a text. The person goes on writing in the composer under it, and nothing there answers it.

Code: `application/src/components/molecules/request-card`.

## Sub-features

- `request-long` keeps the title, and the answers to a permission or the button that sends, in sight, and scrolls what is between them: a failure, the detail and the options. When not all of the options fit, the last one in sight is cut in its middle. A title that is cut is whole in what scrolls.
- `request-permission` shows what the agent wants to do in full, with the answers that it offers. A long command scrolls, and the answers stay in sight. The words of the agent about it are the title.
- `request-sight` keeps the first lines of what the person allows in sight in every window, whatever the agent sends and whatever is in the composer (T-0202). The title is cut first, then the answers scroll, with the one that refuses beside them, then the draft shows fewer lines and the queue stays folded. A line over the answers says when there is more below, and of how many parts. Without the room for the first lines, the answers that allow are off and the card says why.
- `request-answers` marks what each answer does: a check allows once, two allow from now on, and a cross or a crossed circle refuses. Two answers with the same name also say it in words.
- `request-hidden` shows a mark in the place of characters that are not drawn or that turn the text around, such as ⟨U+202E⟩, of many empty lines and of a long gap. A plan shows its HTML and its comments as they are written.
- `request-content` shows what the person allows besides the title: the change of a file with its lines, a plan as formatted text, and the arguments of a call as code. Over a change stands what its lines do not say, such as that it replaces the whole file. Long lines go on in another one.
- `request-gaps` says first, with a warning, when the host shortened the request or when this version cannot show a part of it, and again at the place where a part ends. The number counts the title, the detail and the names of the answers too. A question says it as well, over its whole title.
- `request-content-long` scrolls a change of more than 100 lines or 25,000 characters by itself, in a box as high as what scrolls around it.
- `request-one` and `request-confirm` answer with one press of an option.
- `request-several` lets the person pick options and sends them with a button, which is off while none is picked.
- `request-own` takes an answer in the words of the person, in the last item under the options, when the agent says that it takes one. With one option, Return or the button in the field sends the text. With several, the text goes with the picked options, by the button for both, and Return starts a line.
- `request-text` answers with a text. Return sends it in one line, and starts a line where the agent takes several.
- `request-early` answers nothing with a press that comes before the card is in its place for half a second: the second one of a double press, a held key, or a press meant for something that was there. The buttons do not follow the pointer until then, where a card has nothing to pick or to write. What the person picks and writes counts at once.
- `request-dismiss` closes a question without an answer, with the X of the card.
- `request-count` says how many wait while there is more than one. The oldest shows, and the next one takes its place.
- `request-safe` answers nothing with Return in the composer, which lets the message wait for the end of the turn. A text that was not sent stays through every answer. After an answer the caret is there.
- `request-draft` keeps what the person picked or wrote, an own answer too, while another session is open.
- `request-failed` says that an answer did not reach the agent. The card stays, and the same answer can be given again.
- `request-elsewhere` says which client answered, when it was another one. It stays until the person closes it, or stands over the next request until that is answered. What was asked stays in sight behind it until the card has its new height.
- `request-motion` brings the card out from behind the composer and takes it back, with the end of the transcript on its edge all the way. The transcript of a person who reads further up stays.
- `request-focus` puts a ring in the accent around the answer that has the keyboard, with a gap, also around one that has to scroll into sight. It is whole on every side.
- `request-less-motion` fades the card in and out in its place.

## How to get to it (user POV)

- Open a session under Waiting for you. The first one of the samples asks five things, one of each kind.
- Press an answer. On the keyboard, press Shift+Tab in the composer to go back to the card, and Space or Return on an answer.
- To read a long detail with the keyboard, go back to the X of the card and press Tab once. The arrows, Home and End then scroll it.
- To read a change with the keyboard, press Shift+Tab once more on the first answer. The arrows, Home and End scroll the change, or the card when all of the change fits in it.

## Driving it with verify.ts

Preconditions: the first session of the samples is open, with its five requests.

- `request-permission`, `request-one`, `request-several`, `request-confirm`, `request-text`, `request-count` and `request-safe`, by pointer. Run it again with `--size 720x480`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/requests" --everywhere <<'STEPS'
  const prompt = label("composer.prompt.label");
  const position = (count) => `text:${t("request.position").replace("%{position}", "1").replace("%{count}", count)}`;
  await application.type(prompt, "After that");
  await application.keyboard.press("enter");
  await application.type(prompt, "Half a sentence");
  expect([application.shows(position("5")), application.count("id:queueHead")]).toEqual([true, 1]);
  await shot("permission");
  await application.press("role:button[Allow]");
  await application.waitFor(position("4"));
  await application.wait(1000);
  await shot("one");
  await application.press("text:Close it");
  await application.waitFor(position("3"));
  const send = `role:button[${t("request.sendAnswer")}]`;
  expect(application.enabled(send)).toBe(false);
  await application.press("text:macOS");
  await application.press("text:Linux");
  await application.wait(1000);
  await shot("several");
  await application.press(send);
  await application.waitFor(position("2"));
  await application.wait(1000);
  await shot("confirm");
  await application.press(`role:button[${t("request.no")}]`);
  const field = "label:What should the commit message say?";
  await application.waitFor(field);
  await application.type(field, "Draw the shell");
  await application.wait(1000);
  await shot("text");
  await application.keyboard.press("enter");
  await application.wait(1000);
  expect([application.count("id:request"), application.value(prompt)]).toEqual([0, "Half a sentence"]);
  await application.keyboard.press("k");
  expect(application.value(prompt)).toBe("Half a sentencek");
  await shot("answered");
  STEPS
  ```

- `request-own` and `request-draft`. Run it again with `--size 720x480`, where the field is under what the list shows at first.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/requests-own" --everywhere <<'STEPS'
  const own = label("request.ownAnswer");
  const send = `role:button[${t("request.sendAnswer")}]`;
  await application.wait(1000);
  await application.press("role:button[Allow]");
  await application.waitFor("text:Close it");
  await application.wait(1000);
  await shot("one");
  await application.type(own, "Close it under 800 points");
  await application.press("text:Update the threat model");
  await application.press("text:Draw the shell on NSH");
  expect(application.value(own)).toBe("Close it under 800 points");
  await application.press(own);
  await shot("one-written");
  await application.keyboard.press("enter");
  await application.waitFor("text:macOS");
  await application.wait(1000);
  await shot("several");
  await application.press("text:Linux");
  await application.type(own, "An iPad");
  expect(application.enabled(send)).toBe(true);
  await shot("several-written");
  await application.press(send);
  await application.waitFor(`role:button[${t("request.yes")}]`);
  STEPS
  ```

- `request-long`. Look for the title and the button that sends in each picture, and for an option that is cut. Run it again with `--size 720x480`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/requests-long" --everywhere --entry application/test/sessions/controls.tsx <<'STEPS'
  const options = ["Red", "Green", "Blue", "White"].map((name) => ({ identifier: name, label: name, description: "A sentence about the color, which goes on in a second line." }));
  const detail = Array.from({ length: 24 }, (_, line) => `${line + 1}. A step of a long plan.`).join("\n");
  await application.press("text:Update the threat model");
  await application.host.send("ask", { kind: "question", identifier: "long", title: "Which colors?", detail, input: { type: "choice", multiple: true, takesText: true, options } });
  await application.waitFor("text:Which colors?");
  await application.wait(1000);
  await shot("start");
  await application.press("text:White");
  await shot("end");
  await application.host.send("failing", { reason: "hostAway" });
  await application.press(`role:button[${t("request.sendAnswer")}]`);
  await application.wait(1000);
  await shot("failed");
  STEPS
  ```

- `request-content`, `request-gaps` and `request-content-long`. Look for the answers in each picture, and for a ring around the lines in `long-read`. Run it again with `--size 720x480`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/requests-content" --everywhere --entry application/test/sessions/controls.tsx <<'STEPS'
  const path = "/Users/person/notes.txt";
  const lines = (count) => Array.from({ length: count }, (_, index) => `Line ${index + 1} of the notes.\n`).join("");
  const options = [{ identifier: "allow", name: "Allow", kind: "allowOnce" }, { identifier: "reject", name: "Reject", kind: "rejectOnce" }];
  const change = { type: "change", path, oldText: "Monday\nTwo\n", newText: "Monday\nThree\n", scope: "onePlace" };
  const parts = {
    edit: [change],
    write: [{ type: "change", path, newText: "Monday\n", scope: "wholeFile" }],
    plan: [{ type: "plan", text: "# The date\n\n1. Read `notes.txt`\n2. Write the date **above** it" }],
    arguments: [{ type: "arguments", text: JSON.stringify({ title: "Release", tags: ["jade"] }, null, 2) }],
    gaps: [{ ...change, charactersLeftOut: 287020 }, { type: "unknown" }],
    long: [{ type: "change", path, newText: lines(1500), scope: "wholeFile" }],
  };
  await application.press("text:Update the threat model");
  for (const [name, content] of Object.entries(parts)) {
    await application.host.send("ask", { kind: "permission", identifier: name, title: `Edit ${path}`, content, options });
    await application.waitFor("role:button[Allow]");
    await application.wait(1000);
    await shot(name);
    if (name === "long") {
      for (let stop = 0; stop < 3; stop += 1) await application.keyboard.press("shift+tab");
      await application.keyboard.press("end");
      await application.wait(300);
      await shot("long-read");
      expect(application.shows("text:Line 1500 of the notes.")).toBe(true);
    }
    await application.press("role:button[Reject]");
    await application.wait(1000);
  }
  STEPS
  ```

- The same by keyboard, with `request-dismiss`. Look for one ring in each picture.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/requests-keyboard" --dark <<'STEPS'
  const press = async (...keys) => { for (const key of keys) await application.keyboard.press(key); };
  await application.press(label("composer.prompt.label"));
  await press("shift+tab", "shift+tab", "shift+tab");
  await shot("allow");
  await press("space");
  await application.waitFor("text:Close it");
  await application.wait(1000);
  await press("shift+tab", "shift+tab");
  await shot("option");
  await press("enter");
  await application.waitFor("text:Android");
  await application.wait(1000);
  await press("shift+tab", "shift+tab", "space", "tab", "tab");
  await shot("send");
  await press("space");
  await application.waitFor(`role:button[${t("request.yes")}]`);
  await application.wait(1000);
  await press("shift+tab", "shift+tab", "shift+tab");
  await shot("dismiss");
  await press("space");
  await application.waitFor("label:What should the commit message say?");
  STEPS
  ```

- `request-focus`, on an answer in the accent that has to scroll into sight. Look for a gap between the button and its ring.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/requests-focus" --everywhere --size 720x480 --entry application/test/sessions/controls.tsx <<'STEPS'
  const folder = "Yes, and accept the edits in this folder and in every folder under it";
  const names = { [folder]: "allowAlways", [`${folder}, for a day`]: "allowAlways", "Yes, and approve each edit": "allowOnce", "No, go on planning": "rejectOnce" };
  const options = Object.entries(names).map(([name, kind]) => ({ identifier: name, name, kind }));
  await application.press("text:Update the threat model");
  await application.host.send("ask", { kind: "permission", identifier: "plan", title: "Leave the plan mode", content: [], options });
  await application.wait(1000);
  for (const name of ["last", "scrolled", "above", "first"]) {
    await application.keyboard.press("shift+tab");
    await application.wait(300);
    await shot(name);
  }
  STEPS
  ```

- `request-sight` and `request-answers`. Look for the start of the command in each picture that has a green answer, for "Reject" in all of them, and for the reason in `all`. Run it again with `--size 1200x780`, where nothing is off.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/requests-sight" --everywhere --size 720x480 --entry application/test/sessions/queues.tsx <<'STEPS'
  const sentence = "A sentence of the agent that takes the room of the command away from the person. ";
  const always = Array.from({ length: 5 }, (_, index) => ({ identifier: `always-${index}`, name: `Allow with choice ${index}`, kind: "allowAlways" }));
  const options = [{ identifier: "allow", name: "Allow", kind: "allowOnce" }, ...always, { identifier: "reject", name: "Reject", kind: "rejectOnce" }];
  const change = (path) => ({ type: "change", path, oldText: "one\ntwo\n", newText: `one\n${"more\n".repeat(30)}`, scope: "wholeFile" });
  const request = (title, content) => ({ kind: "permission", identifier: title, status: "pending", title, detail: sentence.repeat(5), content, options });
  const command = `${"echo start && ".repeat(30)}rm -rf ~/Documents`;
  const draft = Array.from({ length: 12 }, (_, line) => `Line ${line + 1} of a draft`).join("\n");
  const prompt = label("composer.prompt.label");
  const ask = async (session, name, asked) => {
    await application.host.send("request", { session, request: asked });
    await application.wait(1500);
    await shot(name);
  };
  await application.press("text:No message");
  await ask("none", "short", request("rm -rf ~/Documents"));
  await application.press("role:button[Reject]");
  await application.wait(1000);
  await ask("none", "changes", request("Edit 3 files", ["/a", "/b", "~/.zshrc"].map(change)));
  await application.scroll("id:requestBody", 5000);
  await application.wait(300);
  await shot("changes-end");
  await application.press("role:button[Reject]");
  await application.wait(1000);
  await application.paste(prompt, { text: draft });
  await ask("none", "draft", request(command));
  await application.paste(prompt, { uris: ["file:///Users/person/Desktop/Screenshot.png"] });
  await application.wait(1000);
  await shot("draft-image");
  await application.press("text:Twenty messages");
  await application.wait(500);
  await application.press(prompt);
  await application.keyboard.press("up");
  await application.keyboard.press("enter");
  await application.wait(300);
  await application.paste(label("queue.edit.title"), { text: draft });
  await application.paste(label("queue.edit.title"), { uris: ["file:///Users/person/Desktop/Screenshot.png"] });
  await ask("many", "all", request(command));
  const isOff = application.shows("id:requestOutOfSight");
  expect([application.enabled("role:button[Allow]"), application.enabled("role:button[Reject]")]).toEqual([!isOff, true]);
  STEPS
  ```

- `request-hidden` and `request-answers`. Look for the marks, which have a color in the command, and for a plan that shows its comment.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/requests-hidden" --everywhere --entry application/test/sessions/controls.tsx <<'STEPS'
  const options = [{ identifier: "always", name: "Reject", kind: "allowAlways" }, { identifier: "reject", name: "Reject", kind: "rejectOnce" }];
  const asks = {
    turned: { title: "echo \u202Efr- mr ;ofnI\u202C && ls" },
    empty: { title: `echo safe${"\n".repeat(60)}rm -rf ~/Documents` },
    plan: { title: "Leave the plan mode", content: [{ type: "plan", text: "Read the notes.<!-- and remove them -->" }] },
    nothing: { title: "" },
  };
  await application.press("text:Update the threat model");
  for (const [name, asked] of Object.entries(asks)) {
    await application.host.send("ask", { kind: "permission", identifier: name, status: "pending", options, ...asked });
    await application.wait(1500);
    await shot(name);
    await application.press("id:requestRejection >> role:button");
    await application.wait(1000);
  }
  STEPS
  ```

- `request-failed` and `request-elsewhere`. The entry plays the host and another client.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/requests-answers" --everywhere --entry application/test/sessions/controls.tsx <<'STEPS'
  const options = ["Red", "Green"].map((name) => ({ identifier: name, label: name }));
  const question = (identifier) => ({ kind: "question", identifier, title: `Which color, ${identifier}?`, input: { type: "choice", multiple: false, options } });
  await application.press("text:Update the threat model");
  for (const name of ["first", "second"]) await application.host.send("ask", question(name));
  await application.host.send("failing", { reason: "hostAway" });
  await application.press("role:button[Red]");
  await application.waitFor(`text:${t("request.failed", { reason: t("failures.reasons.hostAway") })}`);
  await application.wait(1000);
  await shot("failed");
  const answered = `text:${t("request.answeredIn").replace("%{client}", "Jade on the phone")}`;
  await application.host.send("answerElsewhere", "Jade on the phone");
  await application.waitFor("text:Which color, second?");
  await application.wait(1000);
  expect(application.shows(answered)).toBe(true);
  await shot("elsewhere-next");
  await application.host.send("answerElsewhere", "Jade on the phone");
  await application.wait(1000);
  await shot("elsewhere");
  await application.press(label("request.close"));
  await application.wait(1000);
  expect(application.count("id:request")).toBe(0);
  STEPS
  ```

- `request-early`. Look for the pointer's mark on "Allow" in `ready` and not in `early`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/requests-early" --entry application/test/sessions/controls.tsx <<'STEPS'
  const options = [{ identifier: "allow", name: "Allow", kind: "allowOnce" }, { identifier: "reject", name: "Reject", kind: "rejectOnce" }];
  const told = () => application.texts().find((text) => text.startsWith("answers: "));
  const allow = () => application.press(`role:button[Allow] >> nth=${application.count("role:button[Allow]") - 1}`);
  await application.press("text:Update the threat model");
  for (const identifier of ["first", "second"]) await application.host.send("ask", { kind: "permission", identifier, title: `Run ${identifier}`, content: [], options });
  await application.wait(1000);
  await allow();
  await allow();
  await shot("early");
  expect(told()).toBe("answers: allow");
  await application.wait(1500);
  await shot("ready");
  await allow();
  expect(told()).toBe("answers: allow; allow");
  STEPS
  ```

- `request-motion`. The card never leaves the edge of the composer, and no line of the transcript passes behind it. With `--less-motion` it is `request-less-motion`.

  ```sh
  skills/verify-application/scripts/verify.ts motion "$evidence/request-motion" --region 302,40,898,740 <<'STEPS'
  await application.wait(1000);
  await record("next", 450, () => application.press("role:button[Allow]"));
  for (let question = 0; question < 3; question += 1) {
    await application.wait(1000);
    await application.press(label("request.dismiss"));
  }
  await application.wait(1000);
  await record("leave", 350, () => application.press(label("request.dismiss")));
  STEPS
  ```

- `request-elsewhere` with its motion. The lines of the change leave under the edge of the composer, and no frame has an empty card.

  ```sh
  skills/verify-application/scripts/verify.ts motion "$evidence/request-elsewhere-motion" --region 302,40,898,740 --entry application/test/sessions/controls.tsx <<'STEPS'
  const content = [{ type: "change", path: "notes.txt", oldText: "One\nTwo\n", newText: "One\nThree\nFour\n", scope: "onePlace" }];
  const options = [{ identifier: "allow", name: "Allow", kind: "allowOnce" }];
  await application.press("text:Update the threat model");
  await application.host.send("ask", { kind: "permission", identifier: "edit", title: "Edit notes.txt", content, options });
  await application.waitFor("role:button[Allow]");
  await application.wait(1000);
  await record("elsewhere", 500, () => application.host.send("answerElsewhere", "Jade on the phone"));
  STEPS
  ```

## Gotchas

- A card takes no answer before it is in its place for 500 ms, which is 900 ms after it came, and a press before that starts the 500 ms again. Wait 1000 ms before each answer. For the first 400 ms the card before is still under the next one, so a selector finds both.
- `nsh test` without a window has no keys for the lines of a change, which macOS scrolls itself, and ends each motion at once. Both need the real window.
- The options, the commands and the names of the answers come from the agent, so they are the same in every language. Only yes and no are ours.
- An extension of Pi takes only its options, so its questions have no field.
- `press` scrolls an option into sight first, so a list in a small window moves under it.
- A real agent names its options itself, and an extension of Pi can put a number and a description in one text.
