# Changes

A person sees what a session changed on the disk, in each repository, beside its conversation. The list of the sessions and the header have its numbers and its branch. A plugin says it, so without that plugin there is none of it.

Code: `application/src/changes`, `application/src/components/molecules/line-comment`, `application/src/components/molecules/draft-comments`, `application/src/components/molecules/message-comments`, `application/src/components/organisms/changes-panel`, `application/src/components/molecules/file-change`, `application/src/components/molecules/branch-mark`, `application/src/components/atoms/line-counts`.

## Sub-features

- `changes-list` has the repositories with a change, each with its branch, and the files with their lines. In a folder that sessions share, what the others changed is folded under a line with its number.
- `changes-file` opens a file in its place, and says why there are no lines for one that is binary, too large, gone or only renamed.
- `changes-long` opens a change of 10,000 lines, which scrolls by itself under its row.
- `changes-narrow` has one column of numbers in a panel under 400 points, that of the new lines.
- `changes-comparison` compares with the main branch or with the last commit.
- `changes-problem` keeps the list of before when the plugin fails, and says so over it wherever the list is scrolled to.
- `changes-empty` says that nothing changed, that there is no repository, that the plugin looks, or that it is off.
- `changes-marks` shows the lines and the branch in the row of a session, and the branch in the header, which opens the view.
- `changes-phone` opens a file on a page of its own in the sheet of the views.
- `comments-write` opens a field under a line, and the comment stays there until the next message takes it (T-0245). It can be changed and removed.
- `comments-composer` has a line over the text of the composer with the number of the comments. It opens to each of them, and a press on one shows it in its change.
- `comments-message` shows the comments of a message as such in the conversation, and their number in the queue.
- `comments-outdated` keeps a comment whose lines changed over the others, with the lines that it was written on. Without a change of its file, it stands over the list.

## How to get to it (user POV)

- Press the branch in the header of a session. Without room for its name it is an icon.
- Press Option+Command+B, or the button at the right end of the header, and then Changes.
- In the list, go through the files with the arrows. The right one opens a file and the left one closes it.
- On a phone, press the button of the views and then Changes.
- To comment, press the number of a line, drag over several, or press the + beside a line. With the keyboard, go into the lines with Tab, press C, choose with the arrows and press C again. On a phone, press the line itself.

## Driving it with verify.ts

Preconditions: `--entry application/test/changes/window.tsx`. Its sessions have what the plugin of git said about real folders. The titles of the sessions are data, in Portuguese.

- `changes-list`, `changes-file` and `changes-marks`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/changes" --entry application/test/changes/window.tsx <<'STEPS'
  await application.press("text:Mostrar as mudanças de cada sessão >> nth=0");
  await application.press("id:branchMark");
  await application.waitFor("id:changedRepository");
  expect(application.count("id:changedRepository")).toBe(3);
  await application.press("id:changesPanel >> text:system_button.rs");
  await application.waitFor("id:patch");
  await shot("file");
  await application.press("id:changesPanel >> text:system_button.rs");
  await application.press("id:otherChanges");
  await application.waitFor("id:changesPanel >> text:T-0241.md");
  await shot("others");
  STEPS
  ```

- `changes-long` and `changes-problem`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/changes-long" --entry application/test/changes/window.tsx <<'STEPS'
  await application.press("text:Redesenhar o núcleo do host >> nth=0");
  await application.press("id:branchMark");
  await application.waitFor("id:changesPanel >> text:long.rs");
  await application.press("id:changesPanel >> text:long.rs");
  await application.waitFor("id:patch");
  expect(application.layout("id:patch").height).toBeLessThan(700);
  await application.scroll("id:patch", 400);
  await application.host.send("changes", { session: "works", told: { mainBranch: { problem: "git ended with 128" } } });
  await application.waitFor("id:changesProblem");
  await shot("problem");
  STEPS
  ```

- `changes-narrow`, in the smallest window.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/changes-narrow" --size 720x480 --entry application/test/changes/window.tsx <<'STEPS'
  await application.press("text:Escrever o plugin de git >> nth=0");
  await application.press("id:branchMark");
  await application.waitFor("id:changesPanel >> text:host-interfaces.ts");
  await application.press("id:changesPanel >> text:host-interfaces.ts");
  await application.waitFor("id:patch");
  await shot("file");
  STEPS
  ```

- `changes-comparison` and `changes-empty`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/changes-empty" --entry application/test/changes/window.tsx <<'STEPS'
  await application.press("text:Escrever o plugin de git >> nth=0");
  await application.press("id:branchMark");
  await application.waitFor("id:changedFile");
  await application.press("id:comparison");
  await application.press(`text:${t("changes.comparison.uncommitted.title")}`);
  await application.waitFor(`text:${t("changes.empty.nothingUncommitted")}`);
  await shot("nothing");
  await application.host.send("plugin", false);
  await application.waitFor(`text:${t("emptyState.missing.title")}`);
  await shot("off");
  STEPS
  ```

- `comments-write`, `comments-composer` and `comments-message`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/comments" --entry application/test/changes/window.tsx <<'STEPS'
  await application.press("text:Escrever o plugin de git >> nth=0");
  await application.press("id:branchMark");
  await application.waitFor("id:changesPanel >> text:host-interfaces.ts");
  await application.press("id:changesPanel >> text:host-interfaces.ts");
  await application.waitFor("id:patch");
  await application.drag("id:patch >> text:15 >> nth=0", "id:patch >> text:17 >> nth=0");
  await application.waitFor("id:commentField");
  await application.type("id:commentField", "Bh");
  await application.keyboard.press("left");
  await application.keyboard.press("o");
  await application.keyboard.press("t");
  await application.keyboard.press("enter");
  await application.waitFor("id:lineComment >> text:Both");
  await application.press("id:commentSummary");
  await shot("comment");
  await application.type("id:composer", "Fix this.");
  await application.keyboard.press("enter");
  await application.waitFor("id:messageComment");
  await shot("message");
  STEPS
  ```

  The arrow in the middle of the word finds a field that is made again with each key, because the caret is at its end then. The headless runner moves no caret, so the tests cannot find that.

- `comments-outdated`, `comments-write` with the keyboard and on a phone, and the draft after a restart: `nsh test application/test/changes/line-comments.test.tsx`.

## Gotchas

- `application.scroll` on a long change takes seconds, because the tool waits after each step of the wheel. The application does nothing meanwhile.
- The plugin of the tests with a real host gives no view. The changes come only from the host of `jade`, which carries the plugin of git.
- Return and the space bar never reach a binding while the keyboard is on the lines of a `DiffView`, which takes them as a press. So C begins a comment.
- `DiffView` makes every annotation again for another list of them, also the one that the person writes in. `patch-lines.tsx` gives it the same list until a place changes.
- A session whose first message has only comments gets its title from the text that stands before them.
- `nsh test --attach` knows no `application.host`, so a session that stays open cannot play the plugin.
