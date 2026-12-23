# Sessions

The sidebar lists the sessions of the profile in three groups, and the panel shows the transcript of the open one. The search narrows the list.

## Sub-features

- `sessions-groups` puts each session under waiting, working or settled, with its project, host, lines and age.
- `sessions-open` shows the transcript of a session and marks its row.
- `sessions-place` opens a transcript at its end, or where the person left it.
- `sessions-pages` turns the pages of the transcript with Page Up and Page Down, wherever the focus is.
- `sessions-answer` draws the parts of an answer: headings, lists, code, tables, alerts, and links that open in the browser.
- `sessions-none` says that there are no sessions and that none is open, for a profile without sessions.
- `sessions-search` keeps the sessions whose title or project holds the text.
- `sessions-search-empty` says that no session has that name.

## How to get to it (user POV)

- Press a session in the sidebar, or choose it in the [command center](command-center.md).
- Scroll the transcript, or press Page Up and Page Down.
- Press a link in an answer. Drag over a message to select its text.
- Press the search field at the top of the sidebar and type.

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
  await shot("after");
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

- `sessions-none`. The test entry opens the application without sessions.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-none" --everywhere --entry application/test/without-sessions.tsx <<'STEPS'
  await application.waitFor(`text:${t("noSession.text")}`);
  expect(application.shows(`text:${t("sessionList.empty")}`)).toBe(true);
  expect(application.count(label("composer.prompt.label"))).toBe(0);
  await shot("none");
  STEPS
  ```

- `sessions-search` and `sessions-search-empty`. The list narrows, empties with a message, and returns when the field is cleared.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-search" --everywhere <<'STEPS'
  const search = label("sessionList.search.label");
  await application.type(search, "threat");
  expect([application.shows("Update the threat model"), application.shows("Replay the recordings of Pi")]).toEqual([true, false]);
  await shot("found");
  await application.clear(search);
  await application.type(search, "volcano");
  await application.waitFor(`text:${t("sessionList.search.empty")}`);
  await shot("empty");
  await application.clear(search);
  expect(application.shows("Replay the recordings of Pi")).toBe(true);
  STEPS
  ```

## Gotchas

- The title of the open session is in its row and in the top row of the panel, so `text:Draw the shell on NSH` matches twice. Add ` >> nth=0` for the row.
- The spinner of a working session always moves. `compare` leaves it out.
- The button for a new session does nothing yet, unless the text of a link waits: see [Links](links.md). Its tooltip works.
