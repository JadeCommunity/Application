# Links

A `jade://` link opens a session, or a new session with a text that waits for the person to send it. For any other link a message at the top of the panel says why nothing opened. A link brings the main window to the front, also when the settings are over it. [The page of the links](../../../application/src/links/README.md) has their forms.

## Sub-features

- `link-session` opens the session that a link names. What was being written stays with its own session.
- `link-new-session` shows the text of a link under a notice, in a composer where only the button sends. Both are in the middle of the panel.
- `link-long-text` shows a text that is longer than the window from its start, follows the caret through it, and turns its pages with Page Up and Page Down.
- `link-replace` asks before a link replaces the text of a new session.
- `link-discard` throws the text away with the bin, and asks first when the person changed it. The composer behind it has the caret.
- `link-message` says why a link opened nothing, until the person closes it. It stands above what is open and covers nothing. Its X leaves the caret in the composer.
- `link-start` does the same with the link that starts the application.

## How to get to it (user POV)

- Press a link in a browser, a message or a document, or run `open "jade://…"`.
- Press the row of the new session, its button, or Command+N, to come back to a text of a link that was left. Escape in the composer goes back to the session behind it. The bin in the notice discards the text.

## Driving it with verify.ts

Preconditions: `nsh test` hands a link only to a window that is not real. `application/test/links/window.tsx` is the application with an invisible field in its bottom right corner that takes a link instead.

- `link-session`, `link-message` and `link-new-session`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/links" --everywhere --entry application/test/links/window.tsx <<'STEPS'
  const follow = async (link) => {
    await application.clear("id:link");
    await application.type("id:link", link);
    await application.submit("id:link");
  };
  const prompt = label("composer.prompt.label");
  await application.type(prompt, "Half a sentence");
  await follow("jade://session/runner");
  await application.waitFor("text:Start with the runner.");
  expect(application.value(prompt)).toBe("");
  await follow("jade://session/gone");
  await application.waitFor(`text:${t("links.messages.sessionMissing")}`);
  await shot("message");
  await application.press(label("links.close"));
  await follow("jade://new-session?project=Host&prompt=Read%20the%20runner.%0A%0AThen%20say%20what%20is%20missing.");
  await application.waitFor(`text:${t("newSession.fromLink.title")}`);
  expect(application.value(prompt)).toBe("Read the runner.\n\nThen say what is missing.");
  await shot("new-session");
  await application.press(label("composer.send"));
  expect(application.shows(`text:${t("newSession.fromLink.title")}`)).toBe(false);
  await shot("sent");
  STEPS
  ```

- `link-long-text`. Command+Down moves nothing while the caret is still at the end, where the text of a link leaves it.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/link-long-text" --size 720x480 --entry application/test/links/window.tsx <<'STEPS'
  const prompt = label("composer.prompt.label");
  const top = () => application.layout(prompt).y;
  const link = new URLSearchParams({ project: "Host", prompt: "A line.\n".repeat(60).trim() });
  await application.type("id:link", `jade://new-session?${link}`);
  await application.submit("id:link");
  await application.keyboard.press("mod+n");
  const start = top();
  expect(start).toBeGreaterThan(0);
  await shot("start");
  await application.keyboard.press("x");
  expect(top() + application.layout(prompt).height).toBeLessThan(480);
  await application.wait(1200);
  await shot("end");
  await application.keyboard.press("mod+up");
  expect(top()).toBeGreaterThan(0);
  await application.keyboard.press("pagedown");
  expect(top()).toBeLessThan(0);
  STEPS
  ```

- `link-replace` and `link-discard`. The question is an alert of macOS, which `shot` does not show.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/link-replace" --entry application/test/links/window.tsx <<'STEPS'
  const follow = async (text) => {
    await application.clear("id:link");
    await application.type("id:link", `jade://new-session?project=Host&prompt=${text}`);
    await application.submit("id:link");
  };
  await follow("First");
  for (const [answer, text] of [["keep", "First"], ["replace.confirm", "Second"]]) {
    application.onDialog(() => t(`links.${answer}`));
    await follow("Second");
    expect(application.value(label("composer.prompt.label"))).toBe(text);
  }
  expect(application.dialogs().map((dialog) => dialog.title)).toEqual([t("links.replace.title"), t("links.replace.title")]);
  await application.type(label("composer.prompt.label"), " and mine");
  application.onDialog(() => t("links.discard.confirm"));
  await application.press(label("newSession.discard"));
  expect(application.dialogs().at(-1).title).toBe(t("links.discard.title"));
  expect(application.shows(`text:${t("newSession.fromLink.title")}`)).toBe(false);
  STEPS
  ```

- `link-start`, and any link that macOS itself hands over. Only a package claims the scheme, and it shows on the screen. The first package of a worktree takes 3 minutes to build. The last line takes the scheme away again.

  ```sh
  register=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister
  devenv shell -- nsh package application/src/samples.tsx --target macos --sign -
  "$register" -f "$PWD/.nsh/out/Jade.app" && sleep 1
  open -g "jade://session/threat-model" && sleep 3
  process=$(pgrep -f "$PWD/.nsh/out/Jade.app/Contents/MacOS/")
  open -g "jade://session/runner"
  read -r -p "Look at the window, then press Return. "
  kill "$process"; "$register" -u "$PWD/.nsh/out/Jade.app"
  ```

## Gotchas

- The field for the link takes the keyboard, so `window.tsx` cannot prove that the focus leaves the composer. `application/test/links/state.test.tsx` does.
- macOS does not give the scheme to a package in `/tmp`.
- A window that `nsh run` opened never gets a link on macOS.
- A link that comes while a question waits does nothing.
- Return presses nothing in the questions, and Escape keeps the text. A test cannot show it, because it answers an alert by the text of a button.
- NSH tells the place of a caret only while it is in sight, so a jump of the caret that a test expects needs a look at the picture too.
- After a scroll in a text longer than the window, the composer is blank for up to a second while a session works. NSH 0.10.1 draws an `Input` of several lines late while something else moves. Wait before `shot`.
