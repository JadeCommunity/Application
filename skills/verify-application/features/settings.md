# Settings

A person picks the appearance, a theme for each appearance and the language. Each choice shows at once and is there when the application opens again. The settings are a modal over 80% of a desktop window, or up to 90% of one narrower than 900 points, the sheet of the system on iOS and a full screen on Android.

## Sub-features

- `settings-sections` shows the settings of a page under headings, each one with what it does, and the path of the page above them.
- `settings-open` opens the settings, and `settings-close` closes them and gives the focus back.
- `settings-search` leaves in the list the pages that hold the words of the field above it, in their titles, sentences and options.
- `settings-appearance` shows the window dark, light or as the system is, picked from a small picture of the window in each. The pictures have the colors of the picked themes.
- `settings-theme` picks the theme of each appearance. While only one theme of a kind is installed, its row shows the name and no list (D-0136). A theme of a plugin that is gone gives way to the default one, and comes back with its plugin.
- `settings-language` shows every text in the language of the system, in English or in Brazilian Portuguese.
- `settings-kept` opens the application in the look and the language that were picked, from the first frame.
- `settings-phone` shows the list of the pages, a page over it and the way back.

## How to get to it (user POV)

- Press the button at the bottom left of the sidebar, press Command and comma, or run "Open the settings" from the command center.
- Close with Escape, the cross or a press outside. A session that opens, such as from a link, closes them too.
- Inside, the focus starts on the open page. Tab goes from there to the cross and to each control, and Shift+Tab to the search. The arrows change the page and the mode.
- In the search, Return opens the first result and Down goes to the list. Escape clears the words, and closes the settings when there are none.

## Driving it with verify.ts

Preconditions: none. `drive` starts from the default preferences and keeps nothing.

- `settings-open`, `settings-appearance` and `settings-language`, also in the smallest window. Look for text that is cut, a heading that is not on the line of the texts under it, and a card that is hard to tell from the page.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/settings" --everywhere <<'STEPS'
  for (const [width, height] of [[1200, 780], [720, 480]]) {
    await application.setViewport(width, height);
    await application.press(label("sessionList.settings"));
    await application.waitFor(label("settings.close"));
    await shot(`appearance-${width}`);
    await application.press(`text:${t("settings.language.title")}`);
    await application.press(label("settings.language.label"));
    await application.waitFor("text:Português (Brasil)");
    await application.wait(300);
    await shot(`language-${width}`);
    await application.keyboard.press("escape");
    await application.press(label("settings.close"));
    await application.waitFor(label("settings.close"), { state: "gone" });
  }
  STEPS
  ```

- The same by keyboard alone, with `settings-close`. Look for one ring in each picture. The picked mode has an edge in mint without the keyboard too, and the ring stands around that edge. The last key goes to the composer, which had the focus before.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/settings-keyboard" <<'STEPS'
  const prompt = label("composer.prompt.label");
  // The composer is the ninth stop.
  for (let stop = 0; stop < 9; stop += 1) await application.keyboard.press("tab");
  await application.keyboard.press("mod+,");
  await application.waitFor(label("settings.close"));
  await shot("open");
  await application.keyboard.press("down");
  await shot("page");
  for (const stop of ["close", "language"]) {
    await application.keyboard.press("tab");
    await shot(stop);
  }
  await application.keyboard.press("space");
  await application.wait(300);
  await shot("list");
  await application.keyboard.press("escape");
  await application.keyboard.press("shift+tab");
  await application.keyboard.press("shift+tab");
  await application.keyboard.press("up");
  await application.keyboard.press("tab");
  await application.keyboard.press("tab");
  await shot("mode");
  const before = application.viewStyle("id:composer").backgroundColor;
  await application.keyboard.press("left");
  await shot("dark");
  expect(application.viewStyle("id:composer").backgroundColor).not.toBe(before);
  await application.keyboard.press("escape");
  await application.waitFor(label("settings.close"), { state: "gone" });
  await application.keyboard.press("g");
  expect(application.value(prompt)).toBe("g");
  STEPS
  ```

- `settings-search`. The page in front stays while the words leave it out of the list, and Down opens the one that they found.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/settings-search" --everywhere <<'STEPS'
  const search = label("settings.search.label");
  const front = (page) => application.count(`role:tabpanel[${t(page)}]`);
  await application.press(label("sessionList.settings"));
  await application.waitFor(label("settings.close"));
  await application.keyboard.press("a");
  expect(application.value(search)).toBe("");
  await application.press(search);
  for (const key of "idioma") await application.keyboard.press(key);
  await shot("found");
  expect([application.count("role:tab"), front("settings.appearance.title")]).toEqual([1, 1]);
  await application.keyboard.press("down");
  await shot("list");
  expect(front("settings.language.title")).toBe(1);
  await application.keyboard.press("escape");
  expect([application.value(search), application.count("role:tab")]).toEqual(["", 2]);
  await application.press(search);
  for (const key of "volcano") await application.keyboard.press(key);
  await shot("empty");
  await application.keyboard.press("escape");
  await application.keyboard.press("escape");
  await application.waitFor(label("settings.close"), { state: "gone" });
  STEPS
  ```

- From the command center. The focus comes back to the composer, which only the real window shows: the test engine of NSH loses it.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/settings-command" <<'STEPS'
  const prompt = label("composer.prompt.label");
  await application.press(prompt);
  await application.keyboard.press("mod+k");
  await application.type(label("commandCenter.search"), t("settings.open"));
  await shot("command");
  await application.keyboard.press("enter");
  await application.waitFor(label("settings.close"));
  await shot("settings");
  await application.keyboard.press("escape");
  await application.waitFor(label("settings.close"), { state: "gone" });
  await application.keyboard.press("g");
  expect(application.value(prompt)).toBe("g");
  STEPS
  ```

- The change of the appearance. Every surface changes in the same frame.

  ```sh
  skills/verify-application/scripts/verify.ts motion "$evidence/settings-dark" <<'STEPS'
  await application.press(label("sessionList.settings"));
  await application.wait(500);
  await record("dark", 60, () => application.press(`text:${t("settings.appearance.mode.dark")}`));
  STEPS
  ```

- `settings-theme`, with a theme that only this recipe registers. The pictures of System and Dark take its brown, and lose it with the theme.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/settings-theme" --dark --entry application/test/settings/window.tsx <<'STEPS'
  const colors = Object.fromEntries(["sidebar", "background", "card", "muted", "border"].map((token) => [token, "#241a10"]));
  for (const token of ["foreground", "card-foreground", "muted-foreground", "tertiary", "primary", "positive", "negative", "attention"]) colors[token] = "#f0d8b0";
  colors["primary-foreground"] = "#241a10";
  await application.host.send("theme", { identifier: "night-themes/themes/night.json", theme: { name: "Night", kind: "dark", colors } });
  await application.press(label("sessionList.settings"));
  await application.press(label("settings.appearance.themes.dark.label"));
  await application.press("text:Night");
  await shot("picked");
  expect(application.viewStyle("id:composer").backgroundColor).toBe("#241a10ff");
  await application.host.send("remove");
  await shot("gone");
  expect(application.viewStyle("id:composer").backgroundColor).not.toBe("#241a10ff");
  STEPS
  ```

- `settings-sections` with the pointer over a mode that is not picked, which must not look picked, and with a page that has a setting of each type that a plugin can declare. Its fields have no look of ours yet.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/settings-sections" --everywhere --entry application/test/settings/window.tsx <<'STEPS'
  await application.press(label("sessionList.settings"));
  await application.hover(`text:${t("settings.appearance.mode.dark")}`);
  await shot("hover");
  await application.host.send("page");
  await application.press("role:tab[Plugins]");
  await shot("declared");
  STEPS
  ```

- `settings-kept` and `settings-phone`: `nsh test application/test/settings/settings.test.tsx`. It opens the application again with what the first one kept, and runs the phone forms without drawing them.

## Gotchas

- `text:` also finds a part of a text, and a sentence of a setting can hold the name of an option. A press takes the whole text first, but `spanStyle` fails when two match, so give it `>> nth=`.
- The application that `nsh run` or `verify.ts start` opens reads and changes the real preferences, in `~/Library/Application Support/community.jade.application`, which the owner's window uses too. Use `drive` without `--attach` to change a setting.
- With an appearance picked, `setColorScheme` and `--dark` change only the system, and the window keeps the look that was picked.
- A press of the mouse on any button takes the focus out of a field before the settings open. After the button, the focus goes to the composer as they close. With the shortcut it comes back to the field that had it.
- A list of themes needs a second theme of its kind, such as the one that `settings-theme` registers.
- The phone form is not finished and has no recipe (E-0009). On iOS it was seen once in the simulator, and on Android only in the test engine.
