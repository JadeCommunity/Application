# Settings

A person picks the language, whether Jade opens at login, the appearance and a theme for each appearance, and changes the settings of the plugins of the host. Each choice shows at once and is there when the application opens again. The settings are a window of their own on a desktop, the sheet of the system on iOS and a full screen on Android. The window opens over the middle of the main one, at 80% of its size, and later where the person left it.

Code: `application/src/components/organisms/settings`, `application/src/components/organisms/settings-columns`, `application/src/components/organisms/settings-navigation`, `application/src/components/organisms/settings-sections`, `application/src/components/organisms/settings-stack`, `application/src/preferences`, `application/src/settings`.

## Sub-features

- `settings-sections` shows the settings of a page under headings, each group as one segmented list and each setting with what it does, and the path of the page above them.
- `settings-open` opens the window of the settings or brings the open one to the front, and `settings-close` closes it and gives the focus back.
- `settings-beside` leaves the main window usable while the settings are open. A shortcut acts in the window that has the keyboard, and closing the main window closes both.
- `settings-search` leaves in the list the pages that hold the words of the field above it, in their titles, sentences and options.
- `settings-appearance` shows the window dark, light or as the system is, picked from a small picture of the window in each. The pictures have the colors of the picked themes.
- `settings-theme` picks the theme of each appearance, from a list with the default one first and the others that come with the application (D-0157). Each has a swatch of its colors before its name, and so has the button. A letter goes to the next theme that begins with it. A theme of a plugin that is gone gives way to the default one, and comes back with its plugin.
- `settings-language` is on the page General and shows every text in the language of the system, in English or in Brazilian Portuguese.
- `settings-login` opens Jade with its window at login, from the same page of a desktop. It is off at first. macOS keeps it by the identifier of the application, so the page shows what the system has.
- `settings-projects` lists each project with its mark, its name and its folder, and says which folder is gone. A button adds one with the dialog of the system, and the page of the new one opens. A folder that is a project already opens the page of that one.
- `settings-project-mark` chooses the icon and the color of a project on its page. The icon is the letter of the name or any icon of Lucide, from a grid with a search that also finds related words in English. The mark changes everywhere at once: in the list, the header, the composer and the command center.
- `settings-project` is the page of a project, with its name and the button that removes it. That one asks first, with the number of sessions that leave Jade and of agents that have not finished. The folder and the histories of the agents stay.
- `settings-plugins` lists each plugin with its version, how its agent is and what to do about it, and the ones that did not load. A plugin opens a page of its own, and the path of the page goes on to it. The way back is in [Back and forward](history.md).
- `settings-plugin-switch` turns a plugin off and on again, as the first thing on its page. It asks first while sessions of it work or wait, and says how many. The list then says "Turned off" in the place of how its agent is. What the configuration file sets has no switch.
- `settings-plugin-values` changes the settings of a plugin, each with a control of its kind, and takes each back to its default. What the configuration file sets is read only. The value of a variable stays hidden until the person asks to see it.
- `settings-plugin-drafts` keeps a change that the host refused, or that cannot be sent, with what is wrong. It is there when the person comes back to the page, and the row of the plugin in the list says that a change was not saved.
- `settings-plugin-bring-back` leaves a removed variable or argument in its place in gray, and brings it back with the button that removed it, until the person leaves the page. The button that restores a default does the same.
- `settings-kept` opens the application in the look and the language that were picked, from the first frame.
- `settings-phone` shows the list of the pages, a page over it and the way back.
- `settings-host` has the page Host, with how many of the sessions that agents start work at the same time. The file of the configuration can hold the number, and then it says so.

## How to get to it (user POV)

- Press the button at the bottom left of the sidebar, press Command and comma, or run "Open the settings" from the command center.
- For the projects, run "Open the projects" from the command center, or open the link `jade://settings/projects`.
- For the plugins, run "Open the plugins" from the command center. The link `jade://settings/plugins` opens them too, as `jade://settings/general` and `jade://settings/appearance` open those pages. `jade://settings/language` opens General, where the language is now.
- Do the same again to bring an open window to the front, on the page where it was.
- Close with Command+W or the red button. Escape does not close the window.
- Drag the window by the row of its buttons or by the header of the page. It can be as small as 576 by 384 points. The column of the pages has 300 points, and narrows to 200 in a window of less than 676, so that the page keeps 376.
- Inside, the focus starts on the open page. Tab goes from there to each control, and Shift+Tab to the search. The arrows change the page and the mode.
- In a field of a plugin, Return sends the value, and so does leaving the field. Escape goes back to the value that the host has.
- In the search, Return opens the first result and Down goes to the list. Escape clears the words.

## Driving it with verify.ts

Preconditions: none. `drive` starts from the default preferences and keeps nothing.

- `settings-open`, `settings-appearance` and `settings-language`, at the first size and at the smallest. Look for text that is cut, a heading that is not on the line of the texts under it, window buttons that are not on the line of the header, a setting that is hard to tell from the page, and large corners anywhere but at the ends of a group.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/settings" --everywhere <<'STEPS'
  await application.press(label("sessionList.settings"));
  await application.waitUntil(() => application.window("settings").state()?.focused === true);
  for (const [name, width, height] of [["first", 960, 624], ["smallest", 576, 384]]) {
    await application.setViewport(width, height);
    await application.press(`role:tab[${t("settings.appearance.title")}]`);
    await shot(`appearance-${name}`, "settings");
    await application.press(`role:tab[${t("settings.general.title")}]`);
    await shot(`general-${name}`, "settings");
    await application.press(label("settings.general.language.label"));
    await application.waitFor("text:Português (Brasil)");
    await application.wait(300);
    await shot(`list-${name}`, "settings");
    await application.keyboard.press("escape");
  }
  STEPS
  ```

- The same by keyboard alone, with `settings-close`. Look for one ring in each picture. The picked mode has an edge in mint without the keyboard too, and the ring stands around that edge. The last key goes to the composer, which had the focus before.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/settings-keyboard" <<'STEPS'
  const settings = application.window("settings");
  await application.press(label("composer.prompt.label"));
  await application.keyboard.press("mod+,");
  await application.waitUntil(() => settings.state()?.focused === true);
  await shot("open", "settings");
  await application.keyboard.press("tab");
  await shot("language", "settings");
  await application.keyboard.press("space");
  await application.wait(300);
  await shot("list", "settings");
  await application.keyboard.press("escape");
  await application.keyboard.press("shift+tab");
  await application.keyboard.press("down");
  await shot("page", "settings");
  await application.keyboard.press("tab");
  await shot("mode", "settings");
  const before = application.viewStyle("id:composer").backgroundColor;
  await application.keyboard.press("left");
  await shot("dark", "settings");
  await shot("dark-main");
  expect(application.viewStyle("id:composer").backgroundColor).not.toBe(before);
  await application.keyboard.press("escape");
  expect(settings.state()).not.toBe(null);
  await application.keyboard.press("mod+w");
  await application.waitUntil(() => settings.state() === null);
  await application.keyboard.press("g");
  expect(application.value(label("composer.prompt.label"))).toBe("g");
  STEPS
  ```

- `settings-beside`. The keys do nothing in the main window while the settings have the keyboard, and the shortcut brings the settings back on their page.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/settings-beside" --everywhere <<'STEPS'
  const settings = application.window("settings");
  await application.press(label("sessionList.settings"));
  await application.waitUntil(() => settings.state()?.focused === true);
  await application.keyboard.press("down");
  for (const keys of ["mod+k", "mod+b", "mod+n"]) await application.keyboard.press(keys);
  expect([application.count(label("sidebar.hide")), application.count(label("commandCenter.search"))]).toEqual([1, 0]);
  expect(application.count(`text:${t("newSession.title")}`)).toBe(0);
  await shot("main");
  await application.press("text:Run plugins in JavaScript");
  await application.keyboard.press("mod+b");
  await shot("main-used");
  expect([application.count(label("sidebar.show")), settings.state().focused]).toEqual([1, false]);
  await application.keyboard.press("mod+,");
  await application.waitUntil(() => settings.state().focused);
  expect(application.count(`role:tabpanel[${t("settings.appearance.title")}]`)).toBe(1);
  await shot("back", "settings");
  STEPS
  ```

- `settings-search`. The page in front stays while the words leave it out of the list, and Down opens the one that they found.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/settings-search" --everywhere <<'STEPS'
  const search = label("settings.search.label");
  const front = (page) => application.count(`role:tabpanel[${t(page)}]`);
  await application.press(label("sessionList.settings"));
  await application.waitFor(search);
  const pages = application.count("role:tab");
  await application.keyboard.press("a");
  expect(application.value(search)).toBe("");
  await application.press(search);
  for (const key of "escuro") await application.keyboard.press(key);
  await shot("found", "settings");
  expect([application.count("role:tab"), front("settings.general.title")]).toEqual([1, 1]);
  await application.keyboard.press("down");
  await shot("list", "settings");
  expect(front("settings.appearance.title")).toBe(1);
  await application.keyboard.press("escape");
  expect([application.value(search), application.count("role:tab")]).toEqual(["", pages]);
  await application.press(search);
  for (const key of "volcano") await application.keyboard.press(key);
  await shot("empty", "settings");
  STEPS
  ```

- From the command center. The focus comes back to the composer, which only the real window shows: the test engine of NSH loses it.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/settings-command" <<'STEPS'
  const prompt = label("composer.prompt.label");
  const settings = application.window("settings");
  await application.press(prompt);
  await application.keyboard.press("mod+k");
  await application.type(label("commandCenter.search"), t("settings.open"));
  await shot("command");
  await application.keyboard.press("enter");
  await application.waitUntil(() => settings.state()?.focused === true);
  await shot("settings", "settings");
  await settings.pressClose();
  await application.keyboard.press("g");
  expect(application.value(prompt)).toBe("g");
  STEPS
  ```

- The change of the appearance. Every surface of the main window, which the recorder films, changes in the same frame.

  ```sh
  skills/verify-application/scripts/verify.ts motion "$evidence/settings-dark" --live <<'STEPS'
  await application.press(label("sessionList.settings"));
  await application.press(`role:tab[${t("settings.appearance.title")}]`);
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
  await application.press(`role:tab[${t("settings.appearance.title")}]`);
  await application.press(label("settings.appearance.themes.dark.label"));
  await application.press("text:Night");
  await shot("picked", "settings");
  await shot("picked-main");
  expect(application.viewStyle("id:settings").backgroundColor).toBe("#241a10ff");
  await application.host.send("remove");
  await shot("gone", "settings");
  expect(application.viewStyle("id:settings").backgroundColor).not.toBe("#241a10ff");
  STEPS
  ```

- `settings-sections` with the pointer over a mode that is not picked, which must not look picked.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/settings-sections" --everywhere --entry application/test/settings/window.tsx <<'STEPS'
  await application.press(label("sessionList.settings"));
  await application.press(`role:tab[${t("settings.appearance.title")}]`);
  await application.hover(`text:${t("settings.appearance.mode.dark")}`);
  await shot("hover", "settings");
  STEPS
  ```

- `settings-projects` and `settings-project`, with two projects of the same name, one whose folder is gone and one without a session. Look for a name or a folder that is cut.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/settings-projects" --everywhere --entry application/test/settings/projects-window.tsx <<'STEPS'
  const page = "id:settings >> role:tabpanel >> ";
  const remove = `${page}role:button[${t("settings.projects.remove.button")}]`;
  await application.press(label("sessionList.settings"));
  await application.press(`role:tab[${t("settings.projects.title")}]`);
  for (const [size, width, height] of [["first", 960, 624], ["smallest", 576, 384]]) {
    await application.setViewport(width, height);
    await shot(`list-${size}`, "settings");
    await application.press(`${page}text:Notes >> nth=0`);
    await shot(`project-${size}`, "settings");
    await application.press(`label:${t("history.backTo", { place: t("settings.projects.title") })}`);
  }
  await application.press(`${page}text:Notes >> nth=0`);
  application.onDialog(() => t("settings.projects.remove.confirm"));
  await application.scroll(remove, 0);
  await application.press(remove);
  await application.waitFor(`role:tabpanel[${t("settings.projects.title")}]`);
  expect(application.count("text:Write a note")).toBe(0);
  STEPS
  ```

- `settings-project-mark`, with a project that has an icon and a color. Look for an icon that is hard to read at 16 points, a color that goes under in the row, and a grid that hangs out of the smallest window.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/settings-project-mark" --everywhere --entry application/test/settings/projects-window.tsx <<'STEPS'
  const search = label("settings.projects.icon.search");
  await application.press(label("sessionList.settings"));
  await application.press(`role:tab[${t("settings.projects.title")}]`);
  await application.press("id:settings >> role:tabpanel >> text:Jade >> nth=0");
  for (const [size, width, height] of [["first", 960, 624], ["smallest", 576, 384]]) {
    await application.setViewport(width, height);
    await shot(`page-${size}`, "settings");
    await application.press("id:iconPicker");
    await application.waitFor("role:option[Activity]");
    await application.wait(200);
    await shot(`icons-${size}`, "settings");
    await application.keyboard.press("escape");
  }
  await application.press("id:iconPicker");
  await application.type(search, "insect");
  expect(application.texts("id:iconName").join("")).toBe("Bug");
  await application.keyboard.press("enter");
  await application.waitFor(search, { state: "gone" });
  await application.press(`role:radio[${t("settings.projects.color.violet")}]`);
  await shot("chosen", "settings");
  await shot("chosen-main");
  STEPS
  ```

- `settings-plugins` and `settings-plugin-values`, with plugins in every state and a setting of each kind, all made up. Look for a value of a variable that shows before its button was pressed, a control that is not at the end of its row, and an amber icon beside each problem.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/settings-plugins" --everywhere --entry application/test/settings/plugins-window.tsx <<'STEPS'
  const back = `label:${t("history.backTo", { place: t("settings.plugins.title") })}`;
  await application.press(label("sessionList.settings"));
  await application.waitUntil(() => application.window("settings").state()?.focused === true);
  await application.press(`role:tab[${t("settings.plugins.title")}]`);
  for (const [size, width, height] of [["1200", 1200, 780], ["smallest", 576, 384]]) {
    await application.setViewport(width, height);
    await shot(`list-${size}`, "settings");
    for (const plugin of ["Claude Code", "Pi", "Assistant"]) {
      await application.scroll(`text:${plugin}`, size === "smallest" && plugin !== "Claude Code" ? 200 : 0);
      await application.press(`text:${plugin}`);
      await application.wait(300);
      await shot(`${plugin}-${size}`, "settings");
      expect(application.texts().join()).not.toContain("made-up-region");
      await application.press(back);
    }
  }
  STEPS
  ```

- `settings-plugin-switch`, with a session of Pi that works and has a queue. The steps go on to that session, which says why nobody can write in it, and to a new one without any agent.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/settings-plugin-switch" --entry application/test/plugins/switch-window.tsx <<'STEPS'
  const turnOff = async (plugin) => {
    await application.keyboard.press("mod+,");
    await application.press(`role:tab[${t("settings.plugins.title")}]`);
    await application.press(`id:settings >> text:${plugin}`);
    await application.press(label("pluginSwitch.label"));
    await application.waitUntil(() => application.count(`role:button[${t("agent.refresh")}]`) === 0);
  };
  application.onDialog(() => t("pluginSwitch.question.confirm"));
  await application.press("text:Run plugins in JavaScript >> nth=0");
  await turnOff("Pi");
  await shot("page", "settings");
  await application.press(`role:tab[${t("settings.plugins.title")}]`);
  await shot("list", "settings");
  await application.window("settings").pressClose();
  await application.waitFor("id:pluginOff");
  await shot("session");
  await turnOff("Claude Code");
  await application.window("settings").pressClose();
  await application.keyboard.press("mod+n");
  await application.waitFor(`text:${t("pluginSwitch.allOff.title")}`);
  await shot("all-off");
  STEPS
  ```

- `settings-plugin-drafts` and `settings-plugin-bring-back`. The event `fail` plays a host that refuses each change.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/settings-plugin-drafts" --everywhere --entry application/test/settings/plugins-window.tsx <<'STEPS'
  const back = `label:${t("history.backTo", { place: t("settings.plugins.title") })}`;
  const program = label("settings.plugins.standard.program.label");
  await application.press(label("sessionList.settings"));
  await application.press(`role:tab[${t("settings.plugins.title")}]`);
  await application.press("text:Claude Code");
  await application.host.send("fail", { kind: "settingValueInvalid", problem: "no such program" });
  await application.clear(program);
  await application.type(program, "claude-next");
  await application.press(back);
  await application.waitFor(`text:${t("settings.plugins.unsent")}`);
  await shot("left", "settings");
  await application.press("text:Claude Code");
  expect(application.value(program)).toBe("claude-next");
  await shot("again", "settings");
  await application.host.send("fail", undefined);
  await application.press(`role:button[${t("settings.plugins.variables.add")}]`);
  await application.type(label("settings.plugins.variables.name"), "SERVICE_TOKEN");
  await application.press(label("settings.plugins.variables.remove").replace("%{name}", "SERVICE_TOKEN"));
  await shot("removed", "settings");
  await application.keyboard.press("space");
  expect(application.value(label("settings.plugins.variables.name"))).toBe("SERVICE_TOKEN");
  STEPS
  ```

- The same with the host of the computer, on the entry `application/test/host/main.tsx` with the variables of [the page of the host](host.md). A changed program shows how the host finds its agent a moment later. Use made up values, and never the state directory of a person.

- `settings-kept` and `settings-phone`: `nsh test application/test/settings/settings.test.tsx`. It opens the application again with what the first one kept, and runs the phone forms without drawing them.

## Gotchas

- System shows the appearance that macOS really has, for the first second also when `--dark` or `setColorScheme` plays another one. Pick Light or Dark in a recipe.
- `text:` also finds a part of a text, and a sentence of a setting can hold the name of an option. A press takes the whole text first, but `spanStyle` fails when two match, so give it `>> nth=`.
- The application that `nsh run` or `verify.ts start` opens reads and changes the real preferences, in `~/Library/Application Support/community.jade.application`, which the owner's window uses too. Use `drive` without `--attach` to change a setting.
- With an appearance picked, `setColorScheme` and `--dark` change only the system, and the window keeps the look that was picked.
- A press of the mouse on any button takes the focus out of a field before the settings open. After the button, the focus goes to the composer as they close. With the shortcut it comes back to the field that had it.
- A list of themes needs a second theme of its kind, such as the one that `settings-theme` registers.
- The phone form is not finished and has no recipe (E-0009). On iOS it was seen once in the simulator, and on Android only in the test engine.
