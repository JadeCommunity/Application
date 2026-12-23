# Command center

Command+K opens one list over the window, where the person finds a session or a command and opens or runs it. Each command shows its keys, which also work while the list is closed.

## Sub-features

- `center-open` opens the list with its search ready to type in, and closes it with the same keys.
- `center-suggest` lists up to five sessions before anything is typed, those that wait for the person first and without the open one, then the commands.
- `center-search` keeps what holds every word that was typed, in any order and without accents. A session is also found by its host. The commands go first, and up to 50 sessions follow.
- `center-session` opens a session, and its composer takes the focus. `center-command` runs a command. Both close the list.
- `center-new-session` starts a session, or goes back to one that waits with a text, such as that of a [link](links.md). It is dimmed in a profile without sessions.
- `center-highlight` fills the row that Return chooses in gray, with the corners of a session row. A mint edge joins the fill after the arrows or the page keys moved it, and goes away when the pointer moves over a row or the person types.
- `center-escape` clears the search, then closes. The field that had the focus has it again.
- `center-empty` says that nothing has that name.
- `center-shortcut` runs a command by its keys, from a field and over the open list too.
- `center-plugins` lists the commands of each plugin under its name, and dims one that cannot run now. Only a test registers some.

## How to get to it (user POV)

- Press Command+K anywhere in the window. No button opens it.
- Type, move with the arrows and press Return, or press a row.
- Press Command+N for a new session.
- Press Command+B for the command that hides and shows the sidebar.
- Press Escape, Command+K or anywhere beside the list to close it.

## Driving it with verify.ts

Preconditions: none. The titles are also in the sidebar, so name a row by its role: its name is the title, the project and the state.

- `center-open`, `center-suggest`, `center-search`, `center-empty` and `center-escape`, by keyboard alone.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/center" --everywhere <<'STEPS'
  const type = async (text) => { for (const key of text) await application.keyboard.press(key); };
  await application.type(label("composer.prompt.label"), "a");
  await application.keyboard.press("mod+k");
  expect(application.count("role:option")).toBe(6);
  await shot("open");
  await type("s");
  expect(application.layout(`role:header[${t("commandCenter.groups.commands")}]`).y).toBeLessThan(application.layout(`role:header[${t("commandCenter.groups.sessions")}]`).y);
  await shot("search");
  await type("zz");
  await application.waitFor(`text:${t("commandCenter.empty")}`);
  await shot("empty");
  await application.keyboard.press("escape");
  expect(application.count("role:option")).toBe(6);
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
  await application.waitFor(`text:${t("newSession.fromLink.title")}`);
  expect(application.value(label("composer.prompt.label"))).toBe("Fix it");
  STEPS
  ```

- `center-highlight`. `edge` is the color of the border of the row that has the fill, and it is transparent without a mint edge.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/center-highlight" --everywhere <<'STEPS'
  const edge = () => {
    for (let row = 0; row < application.count("role:option"); row += 1) {
      const style = application.viewStyle(`role:option >> nth=${row}`);
      if (style.backgroundColor) return style.borderColors[0];
    }
  };
  await application.keyboard.press("mod+k");
  expect(edge()).toBe("#00000000");
  await shot("open");
  await application.keyboard.press("down");
  expect(edge()).not.toBe("#00000000");
  await shot("arrow");
  await application.hover(`text:${t("sidebar.hide")}`);
  expect(edge()).toBe("#00000000");
  await shot("pointer");
  STEPS
  ```

- `center-suggest` and `center-search` with 2,000 sessions, in the smallest window.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/center-many" --everywhere --size 720x480 --entry application/test/commands/many-sessions.tsx <<'STEPS'
  await application.keyboard.press("mod+k");
  expect(application.count("role:option")).toBe(8);
  await shot("open");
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
- With 2,000 sessions each step takes up to 2 s, because the sidebar draws a row for every session.
