# Menu of the application

The menu at the top of the screen of a Mac: Jade, File, Edit, View, Session, Window and Help. It has the commands of the application with their keys, in the language of the person, and dims what cannot be done now.

Code: `application/src/menu`, `application/src/commands`.

## Sub-features

- `menu-entries` shows what a person expects from a Mac. NSH adds Services to the first menu, and macOS the open windows to Window, dictation and emoji to Edit, and the search to Help.
- `menu-state` follows what the person does: the sidebar hides or shows, the session settles or comes back, and Stop Agent is dimmed without a turn.
- `menu-close` gives Command+W to Close Tab while the panel shows a tab, and Close Window has Shift too then. Without a tab, Command+W closes the window.
- `menu-closed-window` keeps New Session, Add Project, Settings, the command center and Main Window while the window is closed, and each brings it back. Main Window is there only then, because macOS lists an open window by itself.
- `menu-settings` is about the settings while they are in front: Back, Forward and the search are theirs, and the entries of the main window are dimmed.
- `menu-project` lets the person pick a folder, and begins a session in the project. A new session that is empty takes the project instead.
- `menu-search` goes to the search of the sessions, and shows the sidebar for it.

## How to get to it (user POV)

- Open a menu at the top of the screen while Jade is in front, or press the keys beside an entry.
- The command center has Add a project, Stop the agent and Search sessions too.

## Driving it with verify.ts

`nsh test` cannot read the menu of the application, so `application/test/menu/window.tsx` writes it in the storage and chooses an entry by its path. `application/test/menu/menu.test.tsx` has every rule above.

- `menu-state`, `menu-search`, `menu-settings` and `menu-closed-window`, with keys that go through the menu of AppKit:

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/menu" --entry application/test/menu/window.tsx <<'STEPS'
  const entry = (menu, name) =>
    JSON.parse(application.storage().menu)
      .find(({ label }) => label === t(`menu.${menu}`))
      .submenu.find((item) => item && item.label === t(`menu.${name}`));
  const isVisible = () => application.window("main").state()?.visible;
  await application.host.send("choose", [t("menu.view"), t("menu.hideSidebar")]);
  await application.waitUntil(() => entry("view", "showSidebar") !== undefined);
  await application.keyboard.press("mod+alt+f");
  await application.waitUntil(() => entry("view", "hideSidebar") !== undefined);
  await application.keyboard.press("a");
  expect(application.value(label("sessionList.search.label"))).toBe("a");
  await application.keyboard.press("mod+,");
  await application.waitUntil(() => entry("edit", "searchSettings") !== undefined);
  expect(entry("file", "newSession").disabled).toBe(true);
  await application.window("settings").pressClose();
  await application.waitUntil(() => entry("edit", "searchSettings") === undefined);
  await application.keyboard.press("mod+w");
  await application.waitUntil(() => isVisible() === false);
  expect([entry("window", "mainWindow") !== undefined, entry("file", "closeWindow").disabled]).toEqual([true, true]);
  await application.host.send("choose", [t("menu.file"), t("menu.newSession")]);
  await application.waitUntil(() => isVisible() === true);
  await shot("back");
  STEPS
  ```

- `menu-entries` in the menu that macOS shows needs `nsh run application/src/samples.tsx --target macos` in the background, with `-- -AppleLanguages "(pt-BR)"` for the other language, and System Events with the process of its host:

  ```sh
  osascript -e 'tell application "System Events" to get name of menu items of menu 1 of menu bar items of menu bar 1 of (first process whose unix id is <process>)'
  ```

  It reads and chooses also while the screen is locked. No window has the keyboard then, so Close Window, Minimize and the entries of a field do nothing. Stop what you started.

## Gotchas

- The keys of a command are heard by the window first, and by the menu when no window took them. So a key that is held never repeats a command through the menu.
- `{ role: "close" }` outside of the menu Window makes that menu the one where macOS lists the windows.
- The name of the first menu is that of the program, such as `src` in `nsh run` with an entry. A package has its own.
