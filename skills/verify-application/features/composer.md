# Composer

The composer under the transcript takes a message and adds it to the open session.

## Sub-features

- `composer-send` adds the message to the transcript, shows it, empties the field and keeps the focus in it.
- `composer-held` sends nothing with a Return that is still held from before, such as the one that chose a session in the command center or in the list. A held Shift+Return goes on starting lines.
- `composer-lines` grows with the text up to ten lines and scrolls from there. Shift+Return starts a line, and a pasted text keeps its lines.
- `composer-compose` ends the word of an input method with Return, and sends it with the button.
- `composer-floats` lets the transcript pass behind its glass, blurred, and leaves the last message whole above it at the end.
- `composer-model` shortens a long name of a model, and shows all of it in a tooltip.
- `composer-empty` keeps Send disabled while the field has only spaces.

## How to get to it (user POV)

- Press the field at the bottom of the panel, or in the middle of a [new session](sessions.md), type, and press the button with the arrow.
- Press Return in the field. In a new session whose text came from a link, only the button sends.

## Driving it with verify.ts

Preconditions: a session is open.

- `composer-empty` and `composer-send` with the button.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-send" --everywhere <<'STEPS'
  const prompt = label("composer.prompt.label");
  expect(application.enabled(label("composer.send"))).toBe(false);
  await shot("empty");
  await application.type(prompt, "Keep it open");
  await shot("written");
  await application.press(label("composer.send"));
  await application.waitFor("text:Keep it open");
  expect([application.value(prompt), application.enabled(label("composer.send"))]).toEqual(["", false]);
  await shot("sent");
  STEPS
  ```

- `composer-send` with Return.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-return" <<'STEPS'
  const prompt = label("composer.prompt.label");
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
  const line = height();
  await application.press(prompt);
  for (const key of ["a", "shift+enter", "b"]) await application.keyboard.press(key);
  expect([application.value(prompt), height()]).toEqual(["a\nb", 2 * line]);
  await application.paste(prompt, { text: "\n1\n2\n3\n4\n5\n6\n7\n8\n9\n10\n11\n12" });
  await application.wait(300);
  expect(height()).toBe(10 * line);
  await shot("ten-lines");
  STEPS
  ```

- `composer-compose`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-compose" <<'STEPS'
  const prompt = label("composer.prompt.label");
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

- `composer-floats`. A link in the table stands beside the composer, and a press on it opens it. Look at what passes behind, in each picture.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-floats" --everywhere --entry application/test/conversations.tsx <<'STEPS'
  await shot("end");
  await application.scroll("id:transcript", -150);
  await shot("text");
  await application.press("text:Rich answer >> nth=0");
  await application.setViewport(1200, 480);
  await application.scroll("id:transcript", -300);
  await shot("table");
  await application.press("text:application", { position: { x: 4, y: 8 } });
  expect(application.openedUrls()).toEqual(["https://example.com/file"]);
  STEPS
  ```

- `composer-model`. The entry has a session whose model has a long name.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-model" --entry application/test/conversations.tsx <<'STEPS'
  await application.press("text:Long names >> nth=0");
  await application.setViewport(720, 480);
  await application.drag(label("sidebar.resize"), { x: 200 });
  const model = "text:Claude Opus 5.5 with a million tokens of context";
  expect(application.layout(model)).toMatchObject({ clipped: false });
  await application.hover(model);
  await application.waitUntil(() => application.count(model) === 2);
  await shot("model");
  STEPS
  ```

## Gotchas

- While the field holds a text, `text:` also matches the field. Check that the field is empty before you count the message.
- `submit` stands for the Return of a keyboard on the screen, which a desktop ignores. Press `enter` instead.
- No step holds a key, so `composer-held` has no recipe. T-0139 proved it with a library in the AppKit host that posted the repeats of macOS. Try it by hand: leave a text in a session, open another, and hold Return on the first one in the command center.
- `compose` stands in for an input method. Nobody has tried a real one.
- No agent answers. The sessions are samples until `jade-client` exists.
