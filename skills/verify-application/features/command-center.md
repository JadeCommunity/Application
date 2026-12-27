# Command center

Command+K opens one list over the window, where the person finds a session or a command and opens or runs it. Each command shows its keys, which also work while the list is closed.

Code: `application/src/components/organisms/command-center`, `application/src/commands`.

## Sub-features

- `center-open` opens the list with its search ready to type in, and closes it with the same keys.
- `center-suggest` lists up to five sessions before anything is typed, without the open one, then the commands, with New session first. The sessions that wait for the person come first, from the longest wait (D-0136), then the active and the working ones from the last change, and the settled ones last. Each row says the state and, except for a working one, the age.
- `center-more` ends the list in the middle of a row when more follow, at any height of the window. `height.ts` repeats the heights that the classes give.
- `center-search` keeps what holds every word that was typed, in any order and without accents. The commands go first when the name of one holds the words, and that one before those that match by their hidden words. Otherwise the sessions do, up to 50 of them, before the commands that match only by their hidden words. A session is also found by its host, which its row then names.
- `center-names` shows the title and the project whole in a tooltip when one of them is cut.
- `center-session` opens a session, and its composer takes the focus. `center-command` runs a command. Both close the list.
- `center-settle` settles the open session, or brings it back when it is settled. While that one waits or works, it settles the session when the agent is done. It has no keys.
- `center-new-session` starts a session, beside one that waits with a text, such as that of a [link](links.md). It is dimmed on a host without sessions.
- `center-highlight` fills the row that Return chooses in gray, with the corners of a session row. It has no edge, whether the keys or the pointer moved it (D-0135).
- `center-escape` clears the search, then closes. The field that had the focus has it again.
- `center-empty` says that nothing matches, with the words that were typed.
- `center-shortcut` runs a command by its keys, from a field and over the open list too.
- `center-plugins` lists the commands of each plugin under its name, and dims one that cannot run now. Only a test registers some.

## How to get to it (user POV)

- Press Command+K anywhere in the window, or choose Command Center in the menu View. No button opens it.
- Type, move with the arrows and press Return, or press a row.
- Press Command+N for a new session.
- Press Command+B for the command that hides and shows the sidebar.
- Press Escape, Command+K or anywhere beside the list to close it.

## Driving it with verify.ts

Preconditions: none. The titles are also in the sidebar, so name a row by its role: its name is the title, the project and the state, such as `Update the threat model, Documentation, Active, 1d`.

- `center-open`, `center-suggest`, `center-search`, `center-empty` and `center-escape`, by keyboard alone.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/center" --everywhere <<'STEPS'
  const type = async (text) => { for (const key of text) await application.keyboard.press(key); };
  await application.type(label("composer.prompt.label"), "a");
  await application.keyboard.press("mod+k");
  const suggested = application.count("role:option");
  expect(suggested).toBeGreaterThan(3);
  await shot("open");
  await type("s");
  expect(application.layout(`role:header[${t("commandCenter.groups.commands")}]`).y).toBeLessThan(application.layout(`role:header[${t("commandCenter.groups.sessions")}]`).y);
  await shot("search");
  await type("zz");
  await application.waitFor(`text:${t("commandCenter.empty").replace("%{search}", "szz")}`);
  await shot("empty");
  await application.keyboard.press("escape");
  expect(application.count("role:option")).toBe(suggested);
  await application.keyboard.press("escape");
  expect(application.count(label("commandCenter.label"))).toBe(0);
  await type("b");
  expect(application.value(label("composer.prompt.label"))).toBe("ab");
  STEPS
  ```

- `center-session`, `center-command` and `center-shortcut`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/center-choose" <<'STEPS'
  const type = async (text) => { for (const key of text) await application.keyboard.press(key === " " ? "space" : key); };
  await application.keyboard.press("mod+k");
  await type("model docu");
  await application.keyboard.press("enter");
  await application.waitFor("text:Name the new repositories in the threat model.");
  await type("ok");
  expect(application.value(label("composer.prompt.label"))).toBe("ok");
  await shot("session");
  await application.keyboard.press("mod+k");
  await type("sidebar");
  await application.keyboard.press("enter");
  await application.waitFor(label("sidebar.show"));
  await shot("command");
  await application.keyboard.press("mod+k");
  await application.keyboard.press("mod+b");
  expect([application.count(label("sidebar.hide")), application.count(label("commandCenter.label"))]).toEqual([1, 0]);
  STEPS
  ```

- `center-settle`. The command changes its name with the state, and the session stays open.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/center-settle" --everywhere <<'STEPS'
  const run = async (name) => {
    await application.keyboard.press("mod+k");
    await shot(name);
    await application.press(`role:option[${t(`session.${name}`)}]`);
  };
  await application.keyboard.press("mod+k");
  expect(application.count(`role:option[${t("session.settleAfterTurn")}]`)).toBe(1);
  await application.keyboard.press("mod+k");
  await application.press("text:Update the threat model");
  await run("settle");
  expect(application.count("text:Update the threat model")).toBe(1);
  await run("bringBack");
  expect(application.count("text:Update the threat model")).toBe(2);
  STEPS
  ```

- `center-new-session`, with the entry that takes a link.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/center-new-session" --entry application/test/links/window.tsx <<'STEPS'
  const row = `role:option[${t("sessionList.newSession")}]`;
  await application.type("id:link", "jade://new-session?project=Host&prompt=Fix%20it");
  await application.submit("id:link");
  await application.press("text:Update the threat model");
  await application.keyboard.press("mod+k");
  await application.waitFor(row);
  await shot("waits");
  await application.press(row);
  expect(application.count(`text:${t("newSession.fromLink.title")}`)).toBe(0);
  expect([application.value(label("composer.prompt.label")), application.count("text:Fix it")]).toEqual(["", 1]);
  STEPS
  ```

- `center-highlight`. `edges` holds the border of each row that has the fill: one row, and no border.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/center-highlight" --everywhere <<'STEPS'
  const edges = () =>
    Array.from({ length: application.count("role:option") }, (_, row) => application.viewStyle(`role:option >> nth=${row}`))
      .filter((style) => style.backgroundColor)
      .map((style) => style.borderColors);
  await application.keyboard.press("mod+k");
  expect(edges()).toEqual([undefined]);
  await shot("open");
  await application.keyboard.press("down");
  expect(edges()).toEqual([undefined]);
  await shot("arrow");
  await application.hover(`text:${t("sidebar.hide")}`);
  expect(edges()).toEqual([undefined]);
  await shot("pointer");
  STEPS
  ```

- `center-suggest`, `center-more`, `center-names` and `center-search` with 500 sessions, in the smallest window. The end of the list cuts the row of the second command in half.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/center-many" --everywhere --size 720x480 --entry application/test/commands/many-sessions.tsx <<'STEPS'
  await application.keyboard.press("mod+k");
  expect(application.count("role:option")).toBeGreaterThan(9);
  const list = application.layout("role:listbox");
  const next = application.layout(`role:option[${t("project.add")}]`);
  expect(next.y + next.height / 2).toBe(list.y + list.height);
  await shot("open");
  await application.hover("role:option >> nth=2");
  await application.waitFor("text:/A project whose name is longer than its place$/");
  await shot("names");
  await application.keyboard.press("m");
  await application.keyboard.press("up");
  await shot("last");
  STEPS
  ```

- `center-plugins`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/center-plugins" --everywhere --entry application/test/commands/window.tsx <<'STEPS'
  await application.host.send("register", { identifier: "open", label: "Open the pull request", group: "GitHub", shortcut: "mod+shift+g" });
  await application.host.send("register", { identifier: "merge", label: "Merge the pull request", group: "GitHub", unavailable: true });
  await application.keyboard.press("mod+k");
  for (const key of ["pagedown", "pagedown"]) await application.keyboard.press(key);
  expect(application.enabled("role:option[Merge the pull request]")).toBe(false);
  await shot("plugins");
  await application.keyboard.press("mod+shift+g");
  await application.waitFor("text:Ran open");
  STEPS
  ```

## Gotchas

- Home and End move the caret in the search, not the highlight.
- The list opens and closes without a motion, so `motion` has nothing to show and less motion changes nothing.
- `accessibility()` gives the rows in the order in which NSH made their views, which is not the one on the screen after a search. Compare `layout` for the order.
- Only the real window cuts a text, so with `--quick` no tooltip shows.
- The half row shows while the list is at its top. After Down or Page Down the list can end between two rows.
- The steps of `center-many` are slower than the others, because the sidebar draws a row for every session.
