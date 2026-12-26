# Conversation

The panel shows what the person and the agent wrote, what the agent did on the way, and what it does now.

Code: `application/src/components/organisms/conversation`, `application/src/components/molecules/context-parts`, `application/src/components/molecules/context-ring`, `application/src/components/molecules/session-path`.

## Sub-features

- `conversation-line` has one line for all that the agent did between two messages. While the agent works it shows the step of this moment with a mark that turns, and how many steps there are. When the run is over it says what it did, such as "Ran 6 commands, read 4 files", with the lines that it changed. A run of one step shows that step.
- `conversation-failure` says on that line how many steps failed and which one was first, and that a step waits for a permission, without opening anything.
- `conversation-programs` names the programs of a command beside the words of the agent. It names none when a part of the command cannot be read for sure, or in a narrow window.
- `conversation-thought` shows the last five lines of a thought while the agent writes it, under the line of the run, or under that of the thought in an open run. They follow the end, and the person can scroll in them, which keeps them until they are at the end again. In a closed run they stay for three seconds after their thought, and the next one goes on in the same place. The line of a thought that is over says how long it took. A thought of one line, or one that comes whole, has only its line.
- `conversation-script` has the tools of a script or of a subagent one level under it. A script that ran one tool shows only that tool, unless the script failed by itself. While a script runs without a tool yet, the line of the run says that the agent works, and names the script after a second.
- `conversation-arrow` has an arrow at the end of each line that opens, which is stronger under the pointer and with the keyboard. A tool without an output has none, and its line does nothing, unless it is a command or its title is cut.
- `conversation-command` opens a command to all of it, with its own lines, over its output. It can be selected and copied, and scrolls when it is high. What the agent says about it shows over it only when the line of the step cuts that. When the host shortened the command, a text under it says how many characters are missing.
- `conversation-open-step` opens a line to its output or to the changes of files, whose lines have a plus or a minus. The line stays where it is, also at the end of the transcript.
- `conversation-run` opens the line of a run to a tree with a line for each step, and the line stays over it. The tree comes out from under the line in 300 ms, also while steps come, and the line does not move. A run of more than 12 lines opens at its last 8, with all of the script that they begin in when there is room. A press brings the 30 before them, and the last three failures are always there. What the person opened stays open as the run grows, and when the run closes and opens again.
- `conversation-large` opens an output of 50,000 lines and a change of 5,000 without a wait that a person notices.
- `conversation-wide` fades the end of a table or of a line of code that is wider than the conversation. It scrolls sideways with a trackpad, and with the arrows, Home and End once Tab reached it.
- `conversation-changed-line` wraps a long line in the change of a file under its number. The low box fades at its lower edge while more lines follow, and has a ring when the keyboard scrolls it. A line of more than 10,000 characters does not wrap. It fades where it goes on, and scrolls sideways with a trackpad, the arrows, Home and End. The card of a permission shows a change in the same way.
- `conversation-copy` copies a whole block of code with a button in its corner, which shows under the pointer and with the keyboard, and says that it did.
- `conversation-status` says under the last message that the agent works, or why it stopped and what to do. It says nothing after an answer, or while a request says that the agent waits.
- `conversation-follow` keeps the end of an answer in sight while it comes.
- `conversation-stay` leaves a person who scrolled up where they are, and has a button that goes to the end.
- `conversation-images` shows the images of a message in a row over its text, each in the room that its size reserves. Only those in sight come from the host. One that did not come says so, and a press or the return of the host brings it.
- `conversation-image-large` opens an image as large as the window lets it be. The arrows and two buttons go to the others of its message. Escape, a press beside it and a button close it, and the keyboard is back where it was. It can be copied and saved from there, and from the menu of the small one.
- `conversation-from-session` shows what another session wrote apart from what the person did (T-0204). A report is a line with how long the work took and what the session cost, and in words that it was stopped, failed or did not finish. It opens to the reason and the words of the session, with a button that opens it. From an older host it opens to the note of that. A brief and a message have an outline and the name of their writer over them, and a press on the name opens that session. One that was deleted has no button.
- `conversation-rests` says under the last message that the agent continues when a session reports, with a button that stops all under it. After the person stopped the agent alone, it says that the others go on and that their reports wait, with a button to continue.
- `conversation-way` has the sessions that the open one comes from in the header, between the project and the title. A press on one opens it.
- `conversation-context` has a ring at the right end of the header, before the button that shows the panel, which fills with the context of the session. A press opens a card with the percentage, the tokens and the cost, which follows them. The pointer alone opens a tooltip with the percentage, or that the size is not known, which goes with the press and comes back only after the pointer left the ring. A second press, Escape and a press elsewhere close it. From 80 percent on the ring has the attention color, and the card says that the context is almost full. A context that takes less than one percent of its window says `<1%`, and the ring has a small mark at its top. Only an empty one says `0%`, without a mark. It is dashed when the agent leaves out one of the two numbers, and is not there when the agent says nothing.
- `conversation-context-parts` shows in that card what fills the context, when the agent says it: a bar of the tokens in use, broken into its parts, and a row for each part with its color, its name, its tokens and its share. A part has its name in the bar when that fits, and the smallest is still 3 points wide. The bar goes to new numbers in 400 ms, and at once with less motion. Screen readers get the rows and skip the bar.

## How to get to it (user POV)

- Open a session. Its transcript opens at the end, or where the person left it.
- Press the line of a step, or go to it with Shift+Tab from the composer and press Space or Return.
- Press the round button over the composer, or scroll, to go to the end.
- Rest the pointer on the ring in the header.
- Press an image, or go to it with Shift+Tab from the composer and press Space or Return. Its menu opens with the secondary button.

## Driving it with verify.ts

Preconditions: the entry `application/test/sessions/transcripts.tsx`, whose sessions have a long run, a stopped turn, an agent that is not signed in and a large output. Its last session works, and the events `say`, `think`, `call` and `endTurn` play its agent.

- `conversation-line`, `conversation-failure`, `conversation-run`, `conversation-open-step`, `conversation-large` and `conversation-status`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/conversation" --everywhere --entry application/test/sessions/transcripts.tsx <<'STEPS'
  await application.press("text:Long run >> nth=0");
  await shot("run");
  await application.press("id:runLine >> nth=1");
  await application.wait(400);
  await application.press("role:button[Edit src/room.ts]");
  expect(application.shows("text:Read src/list.ts")).toBe(true);
  await shot("opened");
  await application.press("text:Stopped >> nth=0");
  expect(application.shows(`text:${t("turn.cancelled", { agent: "Claude Code" })}`)).toBe(true);
  await shot("stopped");
  await application.press("text:Not signed in >> nth=0");
  await shot("failed");
  await application.press("text:Large output >> nth=0");
  await application.press("id:runLine");
  await application.wait(400);
  await application.press("role:button[cat host.log]");
  await application.waitFor("id:output");
  expect(application.layout("id:output").height).toBe(320);
  await shot("output");
  STEPS
  ```

- `conversation-images` and `conversation-image-large`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/conversation-images" --everywhere --entry application/test/sessions/images.tsx <<'STEPS'
  await application.press("text:Compare the pictures");
  await shot("several");
  await application.press("id:messageImage >> nth=1");
  await application.keyboard.press("right");
  await application.waitFor("id:largeImage");
  await shot("large");
  await application.keyboard.press("escape");
  expect(application.shows("id:imageViewer")).toBe(false);
  STEPS
  ```

- `conversation-changed-line`, with the entry `application/test/sessions/wide.tsx`. Run it again with `--size 1200x780`. The headless engine plays the keys of a `ScrollRegion` and not those of `DiffView`, so only the real window proves the first two.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/conversation-changed-line" --everywhere --size 720x480 --entry application/test/sessions/wide.tsx <<'STEPS'
  const step = (name) => application.press(`text:Edit src/${name}`);
  const edge = (selector, side) => { const at = application.layout(selector); return side === "right" ? at.x + at.width : at.y + at.height; };
  const reach = async () => {
    await application.press(label("composer.prompt.label"));
    for (let stop = 0; stop < 5 && application.count("id:changeRing") === 0; stop += 1) await application.keyboard.press("shift+tab");
  };
  await application.press("text:Long changed lines >> nth=0");
  await application.press("id:runLine");
  await application.wait(400);
  await step("list.ts");
  await application.wait(400);
  await shot("one-line");
  await step("list.ts");
  await step("many.ts");
  await application.wait(400);
  await shot("many-lines");
  await reach();
  await application.keyboard.press("end");
  await application.wait(400);
  expect(edge("text:/.29.;$/", "bottom")).toBeLessThanOrEqual(edge("id:changeBox", "bottom"));
  await shot("many-lines-end");
  await application.keyboard.press("home");
  await application.wait(400);
  expect(application.layout("id:changeBox").y).toBeGreaterThanOrEqual(edge("id:panelHeader", "bottom"));
  await shot("many-lines-start");
  await step("many.ts");
  await step("bundle.min.js");
  await application.wait(700);
  await shot("too-long");
  await reach();
  await application.keyboard.press("end");
  await application.keyboard.press("end");
  await application.wait(400);
  expect(edge("text:/read.3,4.$/", "right")).toBeLessThanOrEqual(edge("id:changeBox", "right"));
  await shot("too-long-end");
  STEPS
  ```

- `conversation-wide` and `conversation-copy`, with the entry `application/test/sessions/wide.tsx`. Look for the fade at the right of the code and of the table, and for a ring around the table. The clipboard is that of the test.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/conversation-wide" --everywhere --size 720x780 --entry application/test/sessions/wide.tsx <<'STEPS'
  await application.press("text:Wide answer >> nth=0");
  await application.press(label("composer.prompt.label"));
  await shot("start");
  await application.keyboard.press("shift+tab");
  await application.keyboard.press("end");
  await shot("table-end");
  await application.press(`${label("code.copy")} >> nth=0`);
  expect(application.clipboard()).toContain("bun run report:coverage --open");
  await shot("copied");
  STEPS
  ```

- `conversation-command`, with the same entry. The second command has no output.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/conversation-command" --everywhere --size 720x480 --entry application/test/sessions/wide.tsx <<'STEPS'
  await application.press("text:Long commands >> nth=0");
  await application.press("id:runLine");
  await application.wait(400);
  await application.press("label:/^rm -rf/");
  expect(application.count("id:wholeTitle")).toBe(1);
  await shot("silent");
  await application.press("label:/^bun test/");
  await application.drag("id:wholeTitle >> nth=0", { x: 100, y: 10 });
  await shot("selected");
  STEPS
  ```

  Those two come from a host that gives only the title. The next ones have their command, and the last one is as long as the host lets it be. The first Shift+Tab goes to the button at the end of the transcript.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/conversation-whole-command" --everywhere --size 720x780 --entry application/test/sessions/wide.tsx <<'STEPS'
  await application.press("text:Whole commands");
  await application.press("id:runLine");
  await application.wait(400);
  await application.press("role:button[Run the tests: bun, tail]");
  await application.drag("id:command", { x: 100, y: 10 });
  await shot("selected");
  await application.press("role:button[Run the tests: bun, tail]");
  await application.press("label:/^Run the tests of every component/");
  expect(application.count("id:commandWords")).toBe(1);
  await shot("words");
  await application.press("label:/^Run the tests of every component/");
  await application.press("role:button[Write the numbers]");
  await application.press(label("composer.prompt.label"));
  await application.keyboard.press("shift+tab");
  await application.keyboard.press("shift+tab");
  await application.keyboard.press("end");
  await shot("longest");
  STEPS
  ```

- `conversation-thought`. For its motions, put the same events into a `record` of `verify.ts motion`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/conversation-thought" --everywhere --entry application/test/sessions/transcripts.tsx <<'STEPS'
  const excerpt = "id:thoughtExcerpt";
  await application.press("text:Growing >> nth=0");
  for (let line = 0; line < 12; line += 1) await application.host.send("think", `${line}: I look at how the list keeps its place while the answer grows.\n\n`);
  await application.waitFor(excerpt);
  await application.wait(500);
  await shot("thinking");
  await application.press("id:runLine");
  await application.wait(400);
  await shot("whole");
  await application.press("id:runLine");
  await application.host.send("endTurn");
  await application.waitFor(excerpt, { state: "gone" });
  expect(application.count(`role:button[${t("step.thought")}]`)).toBe(1);
  await shot("thought");
  STEPS
  ```

- `conversation-failure` and `conversation-programs`. The event `ask` has the turn wait for a permission. For the motion of a run that opens, put the press into a `record` of `verify.ts motion`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/conversation-failure" --everywhere --entry application/test/sessions/transcripts.tsx <<'STEPS'
  const say = (identifier, description, text, status) => application.host.send("change", { identifier, category: "execute", command: { description, text }, status });
  await application.press("text:Growing >> nth=0");
  await say("a", "Run the tests", "bun test | tail -4", "failed");
  await say("b", "Push the branch", "git push", "pending");
  await application.host.send("ask");
  await application.wait(700);
  expect(application.shows(`id:runLine >> text:${t("stepRun.asksPermission")}`)).toBe(true);
  expect(application.shows(`id:runLine >> text:${t("stepRun.failed.one")}`)).toBe(true);
  await shot("closed");
  await application.press("id:runLine");
  await application.wait(400);
  await shot("open");
  STEPS
  ```

- `conversation-follow` and `conversation-stay`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/conversation-follow" --entry application/test/sessions/transcripts.tsx <<'STEPS'
  const say = async (from, to) => { for (let line = from; line < to; line += 1) await application.host.send("say", `${line}: a line of the answer.\n\n`); };
  const toEnd = label("conversation.toEnd");
  await application.press("text:Growing >> nth=0");
  await say(0, 40);
  expect(application.count(toEnd)).toBe(0);
  await shot("followed");
  await application.scroll("id:transcript", -500);
  const place = application.layout("text:/^20: /").y;
  await say(40, 50);
  expect(application.layout("text:/^20: /").y).toBe(place);
  await shot("stayed");
  await application.press(toEnd);
  expect(application.count(toEnd)).toBe(0);
  STEPS
  ```

- `conversation-script`, with the entry `application/test/sessions/transcripts.tsx`. The event `change` starts a tool call of the session "Growing", or changes it.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/conversation-script" --everywhere --entry application/test/sessions/transcripts.tsx <<'STEPS'
  await application.press("text:Scripts >> nth=0");
  for (const run of [0, 1, 2]) await application.press(`id:runLine >> nth=${run}`);
  await application.wait(400);
  const left = (text) => application.layout(`id:stepTree >> text:${text}`).x;
  expect(left("Read stops.ts") - left("Check the count")).toBe(22);
  await shot("ended");
  await application.press("text:Growing >> nth=0");
  const line = (text) => application.shows(`id:runLine >> text:${text}`);
  const say = (changes) => application.host.send("change", { identifier: "script", ...changes });
  await say({ category: "runTools", status: "running" });
  expect(line(t("stepRun.between"))).toBe(true);
  await application.wait(1200);
  expect(line(t("step.script.now"))).toBe(true);
  await shot("runs");
  await say({ identifier: "read", title: "Read list.ts", parent: "script", status: "running" });
  await application.wait(500);
  expect(line("Read list.ts")).toBe(true);
  await shot("runs-a-tool");
  STEPS
  ```

- `conversation-context`, with the entry `application/test/sessions/usages.tsx`, whose agents say all, a part or nothing of their usage. The event `usage` plays the agent of the first session.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/conversation-context" --everywhere --entry application/test/sessions/usages.tsx <<'STEPS'
  const ring = "id:contextRing";
  const card = "id:contextCard";
  const hint = `text:${t("context.filled", { percentage: "5%" })}`;
  await application.hover(ring);
  await application.waitFor(hint);
  expect(application.count(card)).toBe(0);
  await shot("tooltip");
  await application.press(ring);
  await application.wait(1200);
  expect([application.count(card), application.count(hint)]).toEqual([1, 0]);
  await shot("open-under-the-pointer");
  await application.keyboard.press("escape");
  await application.wait(1200);
  expect([application.count(card), application.count(hint)]).toEqual([0, 0]);
  await application.press(ring);
  await application.hover(label("composer.prompt.label"));
  for (const usedTokens of [10_000, 100_000, 190_000]) {
    await application.host.send("usage", { usedTokens, contextWindow: 200_000, cost: { amount: 0.31, currency: "USD" } });
    await application.wait(700);
    await shot(`${usedTokens / 2000}-percent`);
  }
  await application.keyboard.press("escape");
  await application.waitFor(card, { state: "gone" });
  await shot("closed");
  for (const [name, title] of [["unknown-window", "Unknown window"], ["unknown-tokens", "Unknown tokens"], ["cost-alone", "Cost alone"]]) {
    await application.press(`text:${title} >> nth=0`);
    await application.hover(ring);
    await application.waitFor(`text:${t("context.unknown")}`);
    await shot(`${name}-tooltip`);
    await application.press(ring);
    await application.hover(label("composer.prompt.label"));
    await application.wait(300);
    await shot(name);
  }
  await application.press("text:Without usage >> nth=0");
  expect([application.count(ring), application.count(card)]).toEqual([0, 0]);
  STEPS
  ```

- `conversation-context-parts`, with the same entry. Take `motion` with `--region 780,40,420,320` in the place of `drive`, and `record` around the second event, to see the bar move.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/conversation-context-parts" --everywhere --entry application/test/sessions/usages.tsx <<'STEPS'
  const part = (kind, tokens, name) => ({ kind, tokens, name, estimated: true });
  const send = (usedTokens, parts) => application.host.send("usage", { usedTokens, contextWindow: 200_000, parts });
  const width = (index) => application.layout(`id:contextSegment >> nth=${index}`).width;
  await application.press("id:contextRing");
  await send(9800, [part("systemPrompt", 3400), part("systemTools", 4100), part("messages", 2300)]);
  await application.wait(700);
  await shot("few");
  await send(60_000, [part("systemPrompt", 21), part("systemTools", 9800), part("messages", 27_179), part("other", 23_000, "Custom agents")]);
  await application.wait(700);
  expect(width(0)).toBe(3);
  expect(width(2)).toBeGreaterThan(width(3));
  await shot("small-and-unknown");
  STEPS
  ```

- `conversation-from-session`, and `queue-reports` of the [queue](queue.md). Run it again with `--size 720x480`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/from-session" --everywhere --entry application/test/sessions/started.tsx <<'STEPS'
  const go = async (title) => {
    await application.press(`text:${title} >> nth=0`);
    await application.wait(700);
  };
  await go("Round 6");
  await application.press("id:report >> role:button >> nth=0");
  expect(application.shows("text:/^The host now queues/")).toBe(true);
  await shot("report");
  await application.press("id:report >> role:button[/^.*T-0171/] >> nth=0");
  await application.press(`role:button[${t("started.open")}] >> nth=1`);
  await application.wait(700);
  expect(application.count("id:sessionMessage")).toBe(2);
  await shot("brief");
  await go("Reports and prompts wait");
  expect(application.count("id:queueReports")).toBe(1);
  await shot("queue");
  STEPS
  ```

## Gotchas

- The titles and the outputs come from the agent, so they are the same in every language.
- In the real window End goes first to the end of the transcript, while that is out of sight, and only the next press goes to the end of a long line in a change.
- A driver of the real window waits until nothing moves, and the mark of a turn that runs always does. A fast answer can end before the next step.
