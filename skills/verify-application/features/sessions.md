# Sessions

The sidebar lists the sessions of the profile in three groups, and the panel shows the transcript of the open one. The search narrows the list, and a new session starts from the button beside it. A session that opens has its row in sight.

## Sub-features

- `sessions-groups` puts each session under waiting, working or settled, with its project, host, lines and agent. A waiting or settled one also has its age, which is a date after a week. Among the waiting ones, the longest wait comes first.
- `sessions-open` shows the transcript of a session, gives its row a mint fill and puts the caret in its composer.
- `sessions-draft` marks the row of a session with a text that was not sent with a gray pencil, except the open one. A tooltip and the name for screen readers say what it is.
- `sessions-in-sight` scrolls the list to the row of what opened from elsewhere, and clears a search that hides it.
- `sessions-place` opens a transcript at its end, or where the person left it.
- `sessions-pages` turns the pages of the transcript with Page Up and Page Down, wherever the focus is.
- `sessions-answer` draws the parts of an answer: headings, lists, code, tables, alerts, and links that open in the browser.
- `sessions-names` shows a tooltip with the names in full where the row or the header cuts one.
- `sessions-none` says that there are no sessions and that none can start yet, for a profile without sessions.
- `sessions-new` starts an empty session in the project of the open one, with its composer in the middle of the panel and the caret in it. One with a text waits as it is. Its row stands above the groups until its first message. Escape in the composer goes back to the session behind it.
- `sessions-new-empty` forgets a new session without a text, or with blanks alone, when the person goes to another session. Its row goes with it.
- `sessions-first-message` takes the composer from the middle down to its place in the conversation, while the message comes in. Every other way in or out of a new session is instant.
- `sessions-first-message-less-motion` fades the composer out in the middle and in at the bottom, without the movement.
- `sessions-search` keeps the sessions whose title, project or host holds every word, in any order and without accents.
- `sessions-search-empty` names what was searched when nothing is found.
- `sessions-search-clear` empties the search and keeps the caret in it.
- `sessions-less-motion` draws a closed ring that stands still for a working session.

## How to get to it (user POV)

- Press a session in the sidebar, press Return or Space on its row after Tab, or choose it in the [command center](command-center.md).
- Scroll the transcript, or press Page Up and Page Down.
- Press a link in an answer. Drag over a message to select its text.
- Press the plus beside the search, press Command+N, or choose New session in the [command center](command-center.md). Press its row to come back to it.
- Press the search field at the top of the sidebar and type. Press Escape or the cross in the field to clear it.
- Rest the pointer on a row or on the header.

## Driving it with verify.ts

Preconditions: the sidebar is open.

- `sessions-groups`. The three groups and the ages follow the language.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-groups" --everywhere <<'STEPS'
  for (const group of ["waiting", "working", "settled"])
    expect(application.shows(`text:${t(`sessionList.groups.${group}`)}`)).toBe(true);
  await shot("groups");
  STEPS
  ```

- `sessions-open`. The transcript changes, and one row is selected.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-open" <<'STEPS'
  await shot("before");
  await application.press("text:Run plugins in JavaScript");
  await application.waitFor("text:Start with the runner.");
  const rows = (view) => [view, ...view.children.flatMap(rows)];
  const selected = rows(application.accessibility()).filter((view) => view.selected);
  expect(selected.map((view) => view.name).join()).toMatch("Run plugins in JavaScript");
  await application.keyboard.press("a");
  expect(application.value(label("composer.prompt.label"))).toBe("a");
  await shot("after");
  STEPS
  ```

- `sessions-draft`, in the narrowest sidebar and with names that are too long.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-draft" --everywhere --size 720x480 --entry application/test/sessions/crowded.tsx <<'STEPS'
  await application.drag(label("sidebar.resize"), { x: -40 });
  await application.type(label("composer.prompt.label"), "Half a sentence");
  await application.press("text:Short >> nth=0");
  await application.hover("text:/^Corrigir a sessão/ >> nth=0");
  await application.waitUntil(() => application.texts().some((text) => text.endsWith(t("sessionRow.draft"))));
  await shot("draft");
  STEPS
  ```

- `sessions-in-sight`. The command center opens the last session of a long list, first without a search and then with one that hides it. [Links](links.md) and Command+N do the same.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-in-sight" --everywhere --entry application/test/sessions/crowded.tsx <<'STEPS'
  const search = label("sessionList.search.label");
  for (const words of ["", "week"]) {
    if (words !== "") await application.type(search, words);
    await application.keyboard.press("mod+k");
    await application.type(label("commandCenter.search"), "session 12");
    await application.keyboard.press("enter");
    await application.waitUntil(() => application.count("text:Session 12") === 2);
    expect(application.value(search)).toBe("");
    const row = application.layout("text:Session 12 >> nth=0");
    expect(row.y + row.height).toBeLessThan(application.layout(label("sessionList.settings")).y);
    await shot(`in-sight-${words === "" ? "scrolled" : "searched"}`);
  }
  STEPS
  ```

- `sessions-place` and `sessions-pages`. The entry has a transcript of 12 turns.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-place" --everywhere --entry application/test/conversations.tsx <<'STEPS'
  const last = "text:Question number 12";
  const isSeen = () => {
    const [frame, edge] = [application.layout(last), application.layout("id:transcript")];
    return frame !== null && frame.y > edge.y && frame.y + frame.height < application.layout("id:composer").y;
  };
  expect(isSeen()).toBe(true);
  await shot("end");
  await application.press(label("composer.prompt.label"));
  await application.keyboard.press("pageup");
  expect(isSeen()).toBe(false);
  await shot("page-up");
  const place = application.layout(last).y;
  await application.press("text:Rich answer >> nth=0");
  await application.press("text:Many turns >> nth=0");
  expect(application.layout(last).y).toBe(place);
  STEPS
  ```

- `sessions-answer`. The recorded address proves the link. The pictures prove the rest, the selection included.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-answer" --everywhere --entry application/test/conversations.tsx <<'STEPS'
  await application.press("text:Rich answer >> nth=0");
  await shot("end");
  for (const link of ["session", "file", "guide"]) await application.press(`text:${link}`);
  expect(application.openedUrls()).toEqual(["https://example.com/guide"]);
  await application.keyboard.press("pageup");
  await application.drag("text:Show me every part", { x: -60 });
  await shot("selected");
  STEPS
  ```

- `sessions-names`. `crowded.tsx` has long names, old ages and more sessions than the list shows.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-names" --everywhere --size 720x480 --entry application/test/sessions/crowded.tsx <<'STEPS'
  const project = "customer-identity-and-access-management";
  await application.hover("text:build-server-for-continuous-integration.internal.example.com");
  await application.waitUntil(() => application.texts().some((text) => text.includes(`${project} · `)));
  await shot("row");
  await application.hover("text:/");
  await application.waitUntil(() => application.texts().some((text) => text.startsWith(`${project} / `)));
  await shot("header");
  STEPS
  ```

- `sessions-none`. The test entry opens the application without sessions.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-none" --everywhere --entry application/test/without-sessions.tsx <<'STEPS'
  await application.waitFor(`text:${t("noSession.text")}`);
  expect(application.shows(`text:${t("sessionList.empty")}`)).toBe(true);
  expect(application.enabled(label("sessionList.newSession"))).toBe(false);
  expect(application.count(label("composer.prompt.label"))).toBe(0);
  await shot("none");
  STEPS
  ```

- `sessions-new`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-new" --everywhere <<'STEPS'
  await application.press("text:Run plugins in JavaScript");
  await application.press(label("sessionList.newSession"));
  await application.waitFor(`text:${t("newSession.title")}`);
  const composer = application.layout("id:composer");
  expect(Math.round(composer.y + composer.height / 2)).toBe(412);
  await application.keyboard.press("a");
  expect(application.value(label("composer.prompt.label"))).toBe("a");
  await shot("new");
  await application.press("text:Update the threat model");
  await shot("left");
  await application.press(`text:${t("newSession.title")}`);
  expect(application.value(label("composer.prompt.label"))).toBe("a");
  await application.keyboard.press("enter");
  await application.waitUntil(() => application.count(`text:${t("newSession.title")}`) === 0);
  await shot("started");
  STEPS
  ```

- `sessions-new-empty`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-new-empty" <<'STEPS'
  const row = `text:${t("newSession.title")}`;
  for (const [key, count] of [["space", 0], ["a", 1]]) {
    await application.press(label("sessionList.newSession"));
    await application.keyboard.press(key);
    expect(application.count(row)).toBe(2);
    await application.press("text:Update the threat model >> nth=0");
    expect(application.count(row)).toBe(count);
  }
  await shot("kept");
  STEPS
  ```

- `sessions-first-message`. The composer stays one object: its edge, its button and its fill go down together, and it shrinks to one line on the way. Look at each frame, then run it again with `--slower 1`, with `--dark` and in the other sizes. With `--less-motion` it is `sessions-first-message-less-motion`.

  ```sh
  skills/verify-application/scripts/verify.ts motion "$evidence/sessions-first-message" --region 262,40,940,740 <<'STEPS'
  const prompt = label("composer.prompt.label");
  await application.press(label("sessionList.newSession"));
  await application.paste(prompt, { text: "1\n2\n3\n4\n5\n6\n7\n8\n9\n10" });
  await record("send", 500, () => application.keyboard.press("enter"));
  await application.keyboard.press("a");
  expect(application.value(prompt)).toBe("a");
  STEPS
  ```

- `sessions-search`, `sessions-search-empty` and `sessions-search-clear`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-search" --everywhere <<'STEPS'
  const search = label("sessionList.search.label");
  await application.type(search, "server pi");
  expect([application.shows("Replay the recordings of Pi"), application.shows("Update the threat model")]).toEqual([true, false]);
  await shot("found");
  await application.press(label("sessionList.search.clear"));
  await application.keyboard.press("z");
  await application.waitFor(`text:${t("sessionList.search.empty").replace("%{search}", "z")}`);
  await shot("empty");
  await application.keyboard.press("escape");
  expect([application.value(search), application.shows("Update the threat model")]).toEqual(["", true]);
  STEPS
  ```

- `sessions-less-motion`. The ring is whole and mint. `application/test/window.test.tsx` proves that it stands still.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-less-motion" --less-motion <<<'await shot("ring");'
  ```

## Gotchas

- `layout` gives the place where the composer ends as soon as the message is sent, so only `motion` shows how it gets there. To act in the middle of the way, use `--slower 20` and press again in the same `record`.
- The title of the open session is in its row and in the top row of the panel, so `text:Draw the shell on NSH` matches twice. Add ` >> nth=0` for the row. A new session in front has its title in both places too.
- The spinner of a working session always moves, unless the person asked for less motion. `compare` leaves it out.
- Only a real window tells that a text is cut, so `--quick` never shows the tooltip of `sessions-names`.
- On macOS a tooltip opens for the pointer alone. The keyboard gets none, and screen readers read the whole names from the row.
