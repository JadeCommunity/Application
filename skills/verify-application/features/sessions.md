# Sessions

The sidebar lists the sessions of the profile in three groups, and the panel shows the transcript of the open one. The search narrows the list.

## Sub-features

- `sessions-groups` puts each session under waiting, working or settled, with its project, host, lines and age.
- `sessions-open` shows the transcript of a session and marks its row.
- `sessions-none` says that there are no sessions and that none is open, for a profile without sessions.
- `sessions-search` keeps the sessions whose title or project holds the text.
- `sessions-search-empty` says that no session has that name.

## How to get to it (user POV)

- Press a session in the sidebar, or choose it in the [command center](command-center.md).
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
