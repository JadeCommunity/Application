# Sessions

The sidebar lists the sessions of the host in four groups, under one with the drafts, and the panel shows the transcript of the open one. The person settles a session that is done with, which takes it out of the way under the last group, and brings it back from there. The search narrows the list, and a new session starts from the button beside it. A session that opens has its row in sight.

Code: `application/src/components/organisms/session-list`.

## Sub-features

- `sessions-groups` puts each session under waiting, active, working or settled, with its project, host, lines and agent. All but a working one have their age, which is a date after a week. Among the waiting ones the longest wait comes first, and in the other groups the last change. A session whose turn ended is active, and only the person settles it (D-0130).
- `sessions-first` opens the first session of the list as the application starts.
- `sessions-settle` settles an active session with the check that takes the place of its age under the pointer. A settled one has an arrow there, which brings it back.
- `sessions-settle-later` settles a session that waits or works once the agent finishes. The row has a small check beside its mark until then, and the conversation says so. An arrow in the place of the marks keeps the session active.
- `sessions-settle-undo` keeps the row where it was, in gray and with the arrow, while the pointer or the keyboard is in the list. The same press takes a wrong one back, and no other row comes under the pointer. Then the row goes.
- `sessions-settle-open` leaves the open session open. Its mint goes with it to its new row, or to the heading of the folded group.
- `sessions-menu` opens the menu of a row with the second button of the pointer, also on the row of a session under another one: it settles the session or brings it back, and deletes it. A row that settled from there stays as with the button.
- `sessions-delete` deletes a session for good, with every one under it, after a question of the system (T-0163). The question names the session and says what goes: the conversation, the messages in its queue, the sessions under it, the agents that stop, and a text that was not sent. In a paragraph of its own it says what stays. The host counts again: when more goes than the person agreed to, it asks once more. When the open session went, the window shows what it opens with when it starts.
- `sessions-delete-failed` keeps the session and says why over the conversation. A host from before T-0163 settles it, and the message says that.
- `sessions-delete-elsewhere` says in the middle of the panel that the open session was deleted, when another device did it.
- `sessions-swipe` is for a phone: a row moves to the left as in Mail. A short way shows a button that settles the session or brings it back, and a long one does it. A session with a turn keeps its row, and settles once that ends. A finger that stays on a row opens the menu of the system. No swipe deletes.
- `sessions-fold` folds the settled sessions under a heading with their count. The group starts folded, keeps its state until the application ends, and opens for a settled session that opens. A search shows what it finds there and takes the button from the heading.
- `sessions-keyboard` makes the list one stop of Tab, at the open session or where the arrows were. The arrows, Home and End move without opening anything.
- `sessions-press` fills a row that is pressed with a stronger gray than the pointer does.
- `sessions-press-held` keeps the list as it is while a press is on it, so that the press does what it went down for. A session that changes its group meanwhile goes there as the press ends, or as the window loses the focus, and after two seconds at the latest. `application/test/press-hold.test.tsx` proves both of the last with a clock that it moves.
- `sessions-open` shows the transcript of a session, gives its row a mint fill and puts the caret in its composer.
- `sessions-draft` marks the row of a session with a text that was not sent with a gray pencil, except the open one. A tooltip and the name for screen readers say what it is.
- `sessions-queue-paused` marks the row of a session whose queue waits for the person with an amber pause sign, also after a restart of the host. A tooltip and the name for screen readers say what it is. [Queue](queue.md) has its recipe.
- `sessions-in-sight` scrolls the list to the row of what opened from elsewhere, clears a search that hides it and opens the group of a settled one.
- `sessions-place` opens a transcript at its end, or where the person left it.
- `sessions-pages` turns the pages of the transcript with Page Up and Page Down, wherever the focus is.
- `sessions-answer` draws the parts of an answer: headings, lists, code, tables, alerts, and links that open in the browser.
- `sessions-names` shows a tooltip with the names in full where the row or the header cuts one.
- `sessions-none` opens a new session without a project, with the caret in it, for a host without sessions.
- `sessions-no-project` shows a session without a project with an outline in the place of the mark of one, and "No project" in gray. The header has only its title.
- `sessions-new` starts an empty session in the project of the open one, or in the last one used while none is open, with its composer in the middle of the panel and the caret in it. It starts on the model used last. An empty one that is open already stays. Escape in the composer goes back to the session behind it.
- `sessions-drafts` keeps each new session with a text or an image in a group at the top, the last one first, until the person sends or deletes it (D-0154). Its title is the first line of its text, or the number of its images, and a gray pencil says that it was not sent. Its project, model, mode, text and images are there again after the application closed or crashed.
- `sessions-drafts-delete` deletes a draft without a question. Its row stays in gray with an arrow that brings it back, while the pointer or the keyboard is in the list, as with a settled session.
- `sessions-new-empty` forgets a new session without a text, or with blanks alone, when the person goes to another session. Its row goes with it.
- `sessions-first-message` takes the composer from the middle down to its place in the conversation, while the message comes in. Every other way in or out of a new session is instant.
- `sessions-first-message-less-motion` fades the composer out in the middle and in at the bottom, without the movement.
- `sessions-search` keeps the sessions whose title, project or host holds every word, in any order and without accents.
- `sessions-search-empty` names what was searched when nothing is found.
- `sessions-search-clear` empties the search and keeps the caret in it.
- `sessions-less-motion` draws a closed ring that stands still for a working session.
- `sessions-started` has the sessions that an agent started under the row of its own, one line each and one level deep, with the number of those under each. They stand on the rail that the steps of a run have. One that waits for the person has a line there from any level. One that ended has none, and only the [panel](view-panel.md) has it. A session whose started ones are all over looks as one that started none.
- `sessions-started-fold` folds them with the arrow in the row of the session, or with the left arrow key, and that row then has the mark of whatever needs the person most among them. The right arrow key shows them again. The row says how many wait and work in both forms.
- `sessions-started-stop` ends the turn of one with the button of its row, under the pointer and with the right arrow key. Its row stays in gray until the pointer and the keyboard leave the list, so that the next one does not come under them.
- `sessions-started-ends` closes the row of one that ends, unless it is open. The open one keeps its row in its place until another one opens.
- `sessions-started-open` marks the nearest row in sight when the open session is further down and has none.

## How to get to it (user POV)

- Press a session in the sidebar, press Return or Space on its row, or choose it in the [command center](command-center.md).
- Press Tab in the search, or Down, to go to the list. Then press the arrows, Home and End. The button for a new session is not a stop of Tab, because Command+N does the same.
- Rest the pointer on a row and press the check or the arrow at its right. On the keyboard, press the right arrow on the row and then Return or Space, and Return again to take it back. For the open session, choose Settle the session or Bring the session back in the [command center](command-center.md). Screen readers have both as an action of the row.
- Press a session with the secondary button and choose Delete the session…, or choose it in the [command center](command-center.md) or in the [menu](menu.md) Session for the open one. On a phone, keep a finger on the row.
- Press a draft with the secondary button and choose Delete the draft, or press the bin that takes the place of its pencil. On the keyboard, press Delete on its row, or the right arrow and then Return. The arrow in the row brings it back.
- Press the heading Settled to fold and unfold its group, or press Return, Space or the left and right arrows on it.
- Scroll the transcript, or press Page Up and Page Down.
- Press a link in an answer. Drag over a message to select its text.
- Press the plus beside the search, press Command+N, or choose New session in the [command center](command-center.md). Press the row of a draft to go on with it.
- Press the search field at the top of the sidebar and type. Press Escape or the cross in the field to clear it.
- Rest the pointer on a row or on the header.

## Driving it with verify.ts

Preconditions: the sidebar is open.

- `sessions-groups`. The four groups and the ages follow the language.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-groups" --everywhere <<'STEPS'
  for (const group of ["waiting", "active", "working", "settled"])
    expect(application.shows(`text:${t(`sessionList.groups.${group}`)}`)).toBe(true);
  await shot("groups");
  STEPS
  ```

- `sessions-settle-later`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-settle-later" --everywhere <<'STEPS'
  const title = "text:Run plugins in JavaScript >> nth=0";
  await application.press(title);
  await application.hover(title);
  await application.press(label("session.settleAfterTurn"));
  await application.hover(label("composer.prompt.label"));
  expect(application.count("id:settlingMark")).toBe(1);
  await shot("settles");
  await application.hover(title);
  await application.press(label("session.keep"));
  expect(application.count("id:settlingMark")).toBe(0);
  STEPS
  ```

- `sessions-menu`. The question is an alert of the system, which no picture of the window has, so `application/test/sessions/deletion.test.tsx` reads its words.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-menu" --entry application/test/sessions/deleting.tsx <<'STEPS'
  await application.rightClick("text:Update the threat model >> nth=0");
  await application.waitFor(`role:menuitem[${t("session.delete")}]`);
  await shot("menu");
  await application.press(`role:menuitem[${t("session.settle")}]`);
  expect(application.count(label("session.bringBack"))).toBe(1);
  STEPS
  ```

- `sessions-delete-elsewhere`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-delete-elsewhere" --entry application/test/sessions/deleting.tsx <<'STEPS'
  await application.press("text:Update the threat model >> nth=0");
  await application.host.send("removeElsewhere", "quiet");
  expect(application.shows(`text:${t("emptyState.deleted.title", { title: "Update the threat model" })}`)).toBe(true);
  await shot("gone");
  STEPS
  ```

- `sessions-settle`, `sessions-settle-undo` and `sessions-settle-open`, by pointer. The row stays under the pointer until that leaves the list.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-settle" --everywhere <<'STEPS'
  const row = "text:Update the threat model >> nth=0";
  const place = application.layout(row).y;
  await application.press(row);
  await application.hover(row);
  await shot("pointer");
  await application.press(label("session.settle"));
  expect(application.layout(row).y).toBe(place);
  await shot("settled");
  await application.press(label("session.bringBack"));
  expect(application.count(label("session.settle"))).toBe(1);
  await application.press(label("session.settle"));
  await application.hover(label("composer.prompt.label"));
  const heading = t("sessionList.holdsOpen").replace("%{group}", t("sessionList.groups.settled")).replace("%{count}", "2");
  await application.waitFor(`label:${heading}`);
  expect(application.shows("text:Name the new repositories in the threat model.")).toBe(true);
  await shot("gone");
  await application.press(`label:${heading}`);
  await shot("unfolded");
  STEPS
  ```

- `sessions-keyboard` and `sessions-fold`, by keyboard alone and with 23 sessions, in the smallest window. The third session opens, and the last one comes in sight.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-keyboard" --everywhere --size 720x480 --entry application/test/sessions/crowded.tsx <<'STEPS'
  const press = async (...keys) => { for (const key of keys) await application.keyboard.press(key); };
  await application.press(label("sessionList.search.label"));
  await press("tab", "down", "down");
  expect(application.count("text:Answered 1")).toBe(1);
  await shot("arrows");
  await press("right", "enter");
  await shot("settled");
  await press("enter", "left", "enter");
  await application.waitUntil(() => application.count("text:Answered 1") === 2);
  await application.press(label("sessionList.search.label"));
  await press("tab", "end");
  await shot("heading");
  await press("right", "end");
  const last = application.layout("text:Session 12");
  expect(last.y + last.height).toBeLessThan(application.layout(label("sessionList.settings")).y);
  await shot("last");
  STEPS
  ```

- `sessions-fold`, the motion. The heading turns its arrow while the rows show from the top down. With `--less-motion` they fade in where they are, and go at once.

  ```sh
  skills/verify-application/scripts/verify.ts motion "$evidence/sessions-fold" --region 0,60,302,720 --entry application/test/sessions/crowded.tsx <<'STEPS'
  const heading = `text:${t("sessionList.groups.settled")}`;
  await record("unfold", 400, () => application.press(heading));
  await record("fold", 400, () => application.press(heading));
  STEPS
  ```

- `sessions-press-held`. The event `duringPress` plans what happens as the next press goes down. `longPress` holds the button for half a second, as a person does, and `press` sends both halves at once, before the rows can move. The headless engine gives a press also to a row that moved away.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-press-held" --everywhere --entry application/test/sessions/queues.tsx <<'STEPS'
  const prompt = label("composer.prompt.label");
  const open = (title) => application.press(`text:${title} >> nth=0`);
  const hold = async (title, event, value) => {
    await application.host.send("duringPress", { event, value });
    await application.longPress(`text:${title} >> nth=0`);
    await application.wait(600);
  };
  await open("One message");
  await hold("No message", "endTurn", "none");
  await application.keyboard.press("k");
  expect([application.value(prompt), application.count("text:No message")]).toEqual(["k", 2]);
  await shot("its-turn-ended");
  await open("One message");
  await hold("Stopped by the person", "ask", "three");
  expect(application.count("text:Stopped by the person")).toBe(2);
  await shot("another-asked");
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
  await application.press("text:/^Corrigir a sessão/ >> nth=0");
  await application.type(label("composer.prompt.label"), "Half a sentence");
  await application.press("text:Waiting since yesterday");
  await application.hover("text:/^Corrigir a sessão/ >> nth=0");
  await application.waitUntil(() => application.texts().some((text) => text.endsWith(t("sessionRow.draft"))));
  await shot("draft");
  STEPS
  ```

- `sessions-in-sight`. The command center opens the last session of a long list, first out of a folded group and then with a search that hides it. [Links](links.md) and Command+N do the same.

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
  await application.press("text:/^Corrigir a sessão/");
  await application.hover("text:build-server-for-continuous-integration.internal.example.com");
  await application.waitUntil(() => application.texts().some((text) => text.includes(`${project} · `)));
  await shot("row");
  await application.hover("text:/");
  await application.waitUntil(() => application.texts().some((text) => text.startsWith(`${project} / `)));
  await shot("header");
  STEPS
  ```

- `sessions-none` and `sessions-no-project`. The test entry opens the application without sessions.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-none" --everywhere --entry application/test/without-sessions.tsx <<'STEPS'
  const prompt = label("composer.prompt.label");
  await application.waitFor(prompt);
  await shot("none");
  for (const key of ["g", "o", "enter"]) await application.keyboard.press(key);
  await application.waitUntil(() => application.count("text:go") === 3);
  expect(application.count(`text:${t("project.none")}`)).toBe(1);
  await shot("without-project");
  STEPS
  ```

- `sessions-new`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-new" --everywhere <<'STEPS'
  await application.press("text:Run plugins in JavaScript");
  await application.press(label("sessionList.newSession"));
  await application.waitFor(`text:${t("newSession.title")}`);
  const [field, foot] = [application.layout("id:composer"), application.layout("id:composerFoot")];
  expect(Math.round((field.y + foot.y + foot.height) / 2)).toBe(412);
  await application.keyboard.press("a");
  expect(application.value(label("composer.prompt.label"))).toBe("a");
  await shot("new");
  await application.press("text:Update the threat model");
  await shot("left");
  await application.press("id:draftRow");
  expect(application.value(label("composer.prompt.label"))).toBe("a");
  await application.keyboard.press("enter");
  await application.waitUntil(() => application.count("id:draftRow") === 0);
  await shot("started");
  STEPS
  ```

- `sessions-new-empty`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-new-empty" <<'STEPS'
  for (const [key, count] of [["space", 0], ["a", 1]]) {
    await application.press(label("sessionList.newSession"));
    await application.keyboard.press(key);
    expect(application.count("id:draftRow")).toBe(1);
    await application.press("text:Update the threat model >> nth=0");
    expect(application.count("id:draftRow")).toBe(count);
  }
  await shot("kept");
  STEPS
  ```

- `sessions-drafts` and `sessions-drafts-delete`, by pointer. The menu takes the pointer out of the list, and the row stays all the same until the pointer was there again.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-drafts" --everywhere <<'STEPS'
  const prompt = label("composer.prompt.label");
  for (const text of ["Fix the login", "Compare both drawings\nand say what changed"]) {
    await application.keyboard.press("mod+n");
    await application.paste(prompt, { text });
  }
  await shot("open");
  await application.press("text:Update the threat model");
  await application.rightClick("text:Fix the login");
  await application.press("role:menuitem");
  await application.waitFor(label("draftRow.restore"));
  await shot("deleted");
  await application.press(label("draftRow.restore"));
  expect(application.count("id:draftRow")).toBe(2);
  await application.hover("text:Fix the login");
  await application.press(label("draftRow.delete"));
  await application.hover(prompt);
  await application.waitUntil(() => application.count("id:draftRow") === 1);
  await shot("gone");
  STEPS
  ```

- `sessions-drafts` on the disk. `devenv tasks run application:host-test` closes the application and starts it again, and `devenv tasks run application:rust-test` kills a process that writes. The samples keep the drafts in memory.

- `sessions-first-message`. The composer stays one object: its edge, its button and its fill go down together, and it shrinks to one line on the way. Look at each frame, then run it again with `--live`, with `--dark` and in the other sizes. With `--less-motion` it is `sessions-first-message-less-motion`.

  ```sh
  skills/verify-application/scripts/verify.ts motion "$evidence/sessions-first-message" --region 302,40,898,740 <<'STEPS'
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
  await application.waitFor(`text:${t("emptyState.search.title").replace("%{search}", "z")}`);
  await shot("empty");
  await application.keyboard.press("escape");
  expect([application.value(search), application.shows("Update the threat model")]).toEqual(["", true]);
  STEPS
  ```

- `sessions-less-motion`. The ring is whole and mint. `application/test/window.test.tsx` proves that it stands still.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sessions-less-motion" --less-motion <<<'await shot("ring");'
  ```

- `sessions-started`, `sessions-started-fold` and `sessions-started-open`. Run it again with `--size 720x480`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/started" --everywhere --entry application/test/sessions/levels.tsx <<'STEPS'
  const go = async (title) => {
    await application.press(`text:${title} >> nth=0`);
    await application.hover(label("sessionList.search.label"));
    await application.wait(800);
  };
  await go("Round 6 of Jade");
  await shot("one-level");
  await go("The tests of CON and NUL");
  expect(application.shows("id:request")).toBe(true);
  await shot("five-levels");
  await go("Port to Windows");
  expect(application.shows("id:restLine")).toBe(true);
  await application.press("id:foldStarted >> nth=2");
  await application.wait(800);
  await shot("folded");
  STEPS
  ```

- `sessions-started-stop` and `sessions-started-ends`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/started-ends" --entry application/test/sessions/levels.tsx <<'STEPS'
  const ring = "id:startedRow >> text:/^T-0182/";
  const queue = "id:startedRow >> text:/^T-0195/";
  await application.press("id:startedRow >> text:/^T-0175/");
  await application.hover(ring);
  await application.press(label("started.stop"));
  await application.wait(800);
  expect(application.shows(ring)).toBe(true);
  await shot("stopped");
  await application.hover(label("composer.prompt.label"));
  await application.wait(800);
  expect(application.shows(ring)).toBe(false);
  await application.host.send("endTurn", "queue");
  await application.host.send("endTurn", "less");
  await application.wait(800);
  expect(application.shows(queue)).toBe(false);
  expect(application.shows("id:startedRow >> text:/^T-0175/")).toBe(true);
  await shot("open-one-ended");
  STEPS
  ```

## Gotchas

- `layout` gives the place where the composer ends as soon as the message is sent, so only `motion` shows how it gets there. To act in the middle of the way, move the clock with `application.clock.runFor` and press again in the same `record`.
- The title of the open session is in its row and in the top row of the panel, so `text:Draw the shell on NSH` matches twice. Add ` >> nth=0` for the row. The title of a draft is in its row and in its composer.
- The spinner of a working session always moves, unless the person asked for less motion. `compare` leaves it out.
- Only a real window tells that a text is cut, so `--quick` never shows the tooltip of `sessions-names`.
- The button of a row exists only under the pointer or with the keyboard, so `hover` the row before you press it.
- `press` leaves the pointer where it pressed. A settled row goes only after a `hover` outside of the list.
- On macOS Tab follows the places on the screen, and with `--quick` the tree of views. Prove an order of Tab in the real window.
- `requestAnimationFrame` never comes in the real window while the screen of the Mac is locked, so `motion` shows a room that opens or closes frame by frame, such as that of a started session, as a jump. `nsh test` with `application.clock` still measures it.
- A turn never ends in the sample sessions. `application/test/sessions/changing.tsx` ends one when a test sends `endTurn`.
- On macOS a tooltip opens for the pointer alone. The keyboard gets none, and screen readers read the whole names from the row.
