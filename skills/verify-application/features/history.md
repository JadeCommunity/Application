# Back and forward

Two buttons after the window's own go back and forward through what the window showed, as in a browser. In the main window that is the sessions, the drafts and the new sessions. The window of the settings has a history of its own, with its pages and the plugins that open in them.

Code: `application/src/components/molecules/history-buttons`, `application/src/navigation`.

## Sub-features

- `history-steps` goes back and forward. Opening something after a step back drops what was forward.
- `history-hint` says where a step leads, with its keys. A button without a place to go to is dimmed and keeps its place.
- `history-gone` passes over what is gone, such as a deleted draft.
- `history-empty` brings an empty new session back, with its project, although the list forgot it.
- `history-place` keeps both buttons where they are while the sidebar goes and comes.
- `history-keyboard` keeps the keyboard on the button that it pressed, or on the other one at an end, in the settings also after Command+[ and Command+]. In their list it goes with the marked page at once, so an arrow right after a step counts from there. After a press of the pointer, the keys and a command, the composer has the caret.
- `history-settings` goes through the pages of the settings, each where the person had scrolled it. Closing the settings forgets them.
- `history-path` goes up with a part of the path in the settings, such as Plugins in Settings / Plugins / Pi. It is a step back when the person came from there.

A search, a folded group, a side of the window and its tabs are no steps.

## How to get to it (user POV)

- Press the arrows at the top left.
- Press Command+[ and Command+].
- Press the back and the forward button of a mouse, anywhere in the window.
- Choose Back or Forward in the [command center](command-center.md) or in the menu View.
- Press Escape in a new session, which is a step back to the session before it.
- In the settings, press a part of the path in the header. The buttons, the keys and the mouse are the same there.

## Driving it with verify.ts

Preconditions: none.

- `history-steps`, `history-hint` and `history-place`. The label of each button names the place, and both stand at the same point with and without the sidebar.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/history" --everywhere <<'STEPS'
  const to = (direction, place) => `label:${t(`history.${direction}To`, { place })}`;
  const places = () => [0, 1].map((index) => application.layout(`${label("history.label")} >> role:button >> nth=${index}`)?.x);
  await application.press("text:Update the threat model");
  await application.press("text:Run plugins in JavaScript");
  await application.press(to("back", "Update the threat model"));
  expect([application.count(to("back", "Draw the shell on NSH")), application.count(to("forward", "Run plugins in JavaScript"))]).toEqual([1, 1]);
  const open = places();
  await application.hover(to("forward", "Run plugins in JavaScript"));
  await application.waitFor(`text:${t("history.forwardTo", { place: "Run plugins in JavaScript" })}`);
  await application.wait(300);
  await shot("hint");
  await application.press(label("sidebar.hide"));
  await application.waitFor("id:sidebar", { state: "gone" });
  expect(places()).toEqual(open);
  await application.keyboard.press("mod+]");
  expect(application.count(label("history.forward"))).toBe(1);
  await shot("without-sidebar");
  STEPS
  ```

- `history-place` over time: neither button moves while the panel goes over them.

  ```sh
  skills/verify-application/scripts/verify.ts motion "$evidence/history-motion" --region 0,0,520,120 <<'STEPS'
  await application.press("text:Update the threat model");
  await application.hover(label("composer.prompt.label"));
  await record("close", 250, () => application.press(label("sidebar.hide")));
  await record("open", 350, () => application.press(label("sidebar.show")));
  STEPS
  ```

- `history-empty`. The new session comes back with the project that it had, and its row with it.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/history-empty" <<'STEPS'
  await application.press("text:Run plugins in JavaScript");
  await application.press(label("sessionList.newSession"));
  await application.press("text:Update the threat model");
  expect(application.count("id:draftRow")).toBe(0);
  await application.keyboard.press("mod+[");
  expect([application.count("id:draftRow"), application.texts("id:panelHeader").join("").includes("Host")]).toEqual([1, true]);
  await shot("back");
  STEPS
  ```

- `history-settings` and `history-path`. Plugins comes back scrolled as it was, and the path leads up to it.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/history-settings" --everywhere --size 720x480 <<'STEPS'
  const plugins = t("settings.plugins.title");
  const to = (direction, place) => `id:settings >> label:${t(`history.${direction}To`, { place })}`;
  const path = () => application.texts("id:settings >> id:panelHeader").join("");
  await application.press(label("sessionList.settings"));
  await application.press(`role:tab[${plugins}]`);
  await application.press("text:Pi");
  expect(path()).toBe(`${t("settings.title")}/${plugins}/Pi`);
  await shot("plugin", "settings");
  await application.press(`role:link[${plugins}]`);
  expect([path(), application.count(to("forward", "Pi"))]).toEqual([`${t("settings.title")}/${plugins}`, 1]);
  await application.press(to("back", t("settings.appearance.title")));
  expect(path()).toBe(`${t("settings.title")}/${t("settings.appearance.title")}`);
  await application.keyboard.press("mod+]");
  await application.keyboard.press("mod+]");
  expect(path()).toBe(`${t("settings.title")}/${plugins}/Pi`);
  await application.hover(to("back", plugins));
  await application.waitFor(`text:${t("history.backTo", { place: plugins })}`);
  await application.wait(300);
  await shot("hint", "settings");
  STEPS
  ```

## Gotchas

- `application.press(selector, { button: "back" })` presses a button of the mouse only with `--quick`.
- NSH has no event for a swipe between pages on a trackpad, so that does nothing.
- A label is that of one button only as a whole: `label:/^Back/` also finds the group around both.
