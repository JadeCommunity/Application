# Queue

What the person sends while the agent works waits in a card that comes out from behind the composer, in the order in which it goes (D-0158). The next message stands for the queue with the number of the others, and a press shows all of them (T-0239). There the person changes, removes, moves and sends a message, and continues a queue that is paused.

Code: `application/src/components/molecules/prompt-queue`.

## Sub-features

- `queue-join` lets a message wait with Return or with Send during a turn. The field is empty again, and the row comes out from behind it.
- `queue-start` takes the first message into the transcript as a turn ends, from the place where its row was. The other rows stay where they are. With less motion the message fades in.
- `queue-open` shows every message after a press on "+2" beside the next one, and the next one alone after a press on the arrow in the same place. The queue stays open until another session opens or one message is left. Up in the empty field opens it too.
- `queue-row` shows a message on one line behind a grip, with up to three of its images small. Its buttons show under the pointer and with the keyboard, over the end of its text, and the next message has them while no other row does. The one that sends says that it stops the agent while a turn runs. The tooltip has all of a text that is cut, and so has the field after a press.
- `queue-phone` moves a row with a finger on its grip. A swipe removes it, and a long press opens the menu of the system with what can be done, sending included.
- `queue-change` brings a message into the field with its images, and its row says where it is. The draft waits behind it, and is back after the change is saved or cancelled. Images can be removed and not added. Escape and the cross ask only when something would be lost.
- `queue-change-late` keeps the changed text when the agent gets the message meanwhile, or somebody removes it, and sends it as another message. Without a change the draft is back by itself. A press that was meant for the text before sends nothing.
- `queue-kept-back` keeps a change that nobody can save yet. After a start, and each time that another session was open, the host has to bring the session before anyone knows whether the message still waits. The button is off until then, and Return does nothing.
- `queue-remove` removes a message at once. Its row stays with a line through its text until the pointer and the keyboard leave the list, and the same button puts the text and all of its images back in the field, also while the host is away. The row stays when the person keeps a change that is in the field, and an image that the host has lost is named.
- `queue-move` moves a row of the open queue with the pointer, from anywhere on it, or with Option and the arrows, which open it. Escape ends the move of the pointer.
- `queue-press-held` keeps the rows where they are while a press is on them. A message that the agent gets meanwhile leaves its row empty until the press ends, and is in the transcript at once.
- `queue-send-now` sends a message before the others. A turn that runs ends for it, and a ring shows in the row until then. The second press of a double one sends no other message.
- `queue-reports` has the reports of the sessions that this one started on a line of their own under the messages, because the agent gets them after those, all at once. A message that the agent of another session wrote has the name of that session. It can be sent now and moved, and a press opens its writer. Nobody changes or removes it.
- `queue-paused` says over the rows why the queue waits for the person, with one button to continue, also while only the next message shows: the agent did not finish, the host stopped, the model does not take the images, the host cannot read the message, or a reason that only a newer host has.
- `queue-woken` is the pause of the host for a session that others woke too often without a message of the person. The line over the queue says how many times, and "Continue" or a message lets it go on. The session waits for the person in the list, from any depth, with that reason in its tooltip.
- `queue-paused-list` marks the session in the list with an amber pause sign.
- `queue-problem` says over the rows what did not happen and what to do: the queue has 20 messages, the agent has the message already, or the model does not take its images.
- `queue-request` folds the rows to one line under the card of a request, which a button opens. The button is off while the card needs all of the window. What the request asks for and its answers stay in sight.
- `queue-keyboard` goes from an empty field to the last row with Up, and back with Down. The list is one stop of Tab, and the right arrow reaches the buttons of a row. Return changes a message, Delete removes it, and Command and Return send it now.
- `queue-commands` has "Continue the queue", "Send the next queued message now" and "Change the last queued message" in the command center while there is something for them.
- `queue-heard` says to screen readers once that a message waits, that the queue pauses and that it goes on. A row has its actions for them, the moves included.

## How to get to it (user POV)

- While the agent works, type a message and press Return.
- Press "+2" beside the next message to see the others. Press a row to change its message, or rest the pointer on it for its buttons. Drag it to move it.
- Press Up in the empty field to go to the rows with the keyboard.
- Stop a turn while messages wait, and press Continue.

## Driving it with verify.ts

Preconditions: the entry `application/test/sessions/queues.tsx` has a session for each state of a queue: "One message", "Three messages", "Twenty messages", "A request over the queue", "No message", and five that are paused. A test ends a turn with the event `endTurn`, lets one fail with `failTurn`, has the agent ask with `ask` and another client remove a message with `leave`.

- `queue-row`, `queue-paused`, `queue-paused-list`, `queue-request` and `queue-change`. Run it again with `--size 720x480`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/queue" --everywhere --entry application/test/sessions/queues.tsx <<'STEPS'
  const show = async (title, name) => {
    await application.press(`text:${title} >> nth=0`);
    await application.hover("text:Three messages >> nth=0");
    await application.wait(500);
    await shot(name);
  };
  await show("One message", "one");
  await show("Three messages", "three");
  await application.press("id:queueToggle");
  await application.wait(500);
  await shot("three-open");
  await show("Twenty messages", "twenty");
  await application.press("id:queueToggle");
  await application.wait(500);
  await shot("twenty-open");
  await show("A request over the queue", "request");
  await show("Stopped by the person", "paused-stopped");
  await show("After a restart of the host", "paused-restart");
  await show("A model without images", "paused-images");
  await show("A damaged database", "paused-unreadable");
  await show("A reason of a newer host", "paused-newer");
  await application.press("text:Three messages >> nth=0");
  await application.press("id:queueToggle");
  await application.press("text:/^Then look at the errors/");
  await application.wait(500);
  expect(application.count("id:draftImage")).toBe(2);
  await shot("changing");
  STEPS
  ```

- `queue-change-late`, `queue-remove` and `queue-send-now`, by pointer.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/queue-changes" --everywhere --entry application/test/sessions/queues.tsx <<'STEPS'
  const prompt = label("composer.prompt.label");
  const first = "text:Run the tests of the host too.";
  await application.press("text:Three messages >> nth=0");
  await application.type(prompt, "A draft");
  await application.press(first);
  await application.keyboard.press("k");
  await application.host.send("endTurn", "three");
  await application.wait(600);
  await shot("late");
  await application.press("id:send");
  await application.wait(600);
  await application.press("id:queueToggle");
  await application.wait(600);
  expect([application.value(prompt), application.count("id:queuedPrompt")]).toEqual(["A draft", 3]);
  await application.hover("text:/^Then look at the errors/");
  await application.press(label("queue.remove"));
  await application.wait(600);
  await shot("removed");
  await application.press(label("queue.putBack"));
  await application.wait(600);
  expect(application.value(prompt)).toMatch(/^A draft\n\nThen/);
  await application.hover("text:Run the tests of the host too.k");
  await application.press(label("queue.button.stopAndSend"));
  await application.wait(600);
  expect(application.count("id:queuedPrompt")).toBe(1);
  await shot("sent-now");
  STEPS
  ```

- `queue-kept-back`. The event `keepBack` takes the open session away until it is `false`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/queue-kept-back" --everywhere --entry application/test/sessions/queues.tsx <<'STEPS'
  const asked = () => application.texts("id:calls").join();
  await application.press("text:Three messages >> nth=0");
  await application.press("text:Run the tests of the host too.");
  await application.wait(600);
  await application.keyboard.press("k");
  await application.host.send("keepBack", true);
  await application.wait(600);
  await application.keyboard.press("enter");
  expect([asked(), application.enabled("id:send")]).toEqual(["asked: ", false]);
  await shot("kept-back");
  await application.host.send("keepBack", false);
  await application.wait(600);
  await application.keyboard.press("enter");
  await application.wait(600);
  expect(asked()).toBe("asked: change first to Run the tests of the host too.k with 0");
  await shot("saved");
  STEPS
  ```

- `queue-press-held`, in a queue that scrolls, whose rows go up as the first one leaves. [Sessions](sessions.md) says why it takes `longPress`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/queue-press-held" --entry application/test/sessions/queues.tsx <<'STEPS'
  const field = label("queue.edit.title");
  await application.press("text:Twenty messages >> nth=0");
  await application.press("id:queueToggle");
  await application.wait(900);
  await application.host.send("duringPress", { event: "endTurn", value: "many" });
  await application.longPress("text:/^2[.] /");
  await application.wait(600);
  expect([application.value(field).slice(0, 2), application.count("id:queuedPrompt")]).toEqual(["2.", 19]);
  await shot("held");
  STEPS
  ```

- `queue-keyboard` and `queue-move`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/queue-keyboard" --entry application/test/sessions/queues.tsx <<'STEPS'
  const press = async (...keys) => { for (const key of keys) await application.keyboard.press(key); };
  const asked = () => application.texts("id:calls").join();
  await application.press("text:Three messages >> nth=0");
  await press("up", "alt+up");
  await application.wait(600);
  await shot("moved");
  await application.drag("text:Run the tests of the host too.", { x: 0, y: 40 });
  await application.wait(600);
  expect(asked()).toBe("asked: move third before second | move first before second");
  await press("up", "right", "right");
  await shot("button");
  await press("down", "k");
  expect(application.value(label("composer.prompt.label"))).toBe("k");
  STEPS
  ```

- `queue-problem`. The host refuses the twenty-first message, and the images for a model that takes none.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/queue-problem" --everywhere --size 720x480 --entry application/test/sessions/queues.tsx <<'STEPS'
  const prompt = label("composer.prompt.label");
  await application.press("text:Twenty messages >> nth=0");
  await application.type(prompt, "One more");
  await application.keyboard.press("enter");
  await application.waitFor("id:queueProblem");
  await application.wait(500);
  expect(application.value(prompt)).toBe("One more");
  await shot("full");
  await application.press("text:A model without images >> nth=0");
  await application.press(`role:button[${t("queue.continue")}]`);
  await application.waitFor("id:queueProblem");
  await application.wait(500);
  await shot("images");
  STEPS
  ```

- `queue-join`, `queue-start`, `queue-move` and `queue-request`, frame by frame. A run has a minute, which is enough for one motion. Put one of the lines at the end of the steps, and run `start` again with `--less-motion`. Every frame of `start` has the message once, in a row or in the transcript.

  ```sh
  skills/verify-application/scripts/verify.ts motion "$evidence/queue-motion" --region 302,320,898,460 --entry application/test/sessions/queues.tsx <<'STEPS'
  await application.press("text:Three messages >> nth=0");
  await application.press("id:queueToggle");
  await application.type(label("composer.prompt.label"), "One more");
  await application.wait(400);
  // await record("join", 400, () => application.keyboard.press("enter"));
  // await record("move", 400, () => application.drag("text:Run the tests of the host too.", { x: 0, y: 50 }));
  // await record("pause", 400, () => application.host.send("failTurn", "three"));
  // await record("request", 500, () => application.host.send("ask", "three"));
  await record("start", 400, () => application.host.send("endTurn", "three"));
  STEPS
  ```

- With a real host, `devenv tasks run application:host-test` lets messages wait, moves, changes and removes them, stops the turn, and continues. [The page of the host](host.md) says how to try the agents of the computer.

## Gotchas

- `hold` keeps the answers of the host back, `losing` lets it have no image, and `failing` lets every request fail.
- The samples pause a queue only through `failTurn` and the button that stops. The other reasons are in the sessions of the entry.
- While a message is in the field, the label of the field is "Changing a queued message", and `composer.prompt.label` finds nothing.
- The fields take no text of the queue for 500 ms after they got another one, so wait before you send.
- In the real window `drag` goes in one straight line and ends, so no picture shows a row in the hand of the pointer. `dragAndHold` holds it with `--quick`.
