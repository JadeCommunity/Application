# Host

The application lists the sessions of the host of the computer, starts one when none runs, and brings back one that crashed. It says when the host is away, when it did not start and when its version is not supported.

Code: `application/src/components/molecules/host-banner`, `application/src/components/molecules/host-problem`, `application/src/host`.

## Sub-features

- `host-sessions` lists the sessions of a real host, in their groups, as they change. A session without a title is "New session", and its host is "Local".
- `host-start` starts a session on the host with its first message, with or without a project. The text and the composer stay in the middle until the host has both, and the composer then goes down.
- `host-turn` follows a turn: the answer as it comes, what the agent asks, and the button that stops it. A window that opens in the middle of a turn finds it again.
- `host-settle` settles a session on the host, and brings it back.
- `host-away` shows a banner under the header once the host has been away for 2 seconds, with a button that opens the log. It goes when the host is back. What the person reads and writes stays.
- `host-crash` brings back a host that crashed, with the draft and the open session as they were. It tries three times in a row, after 0, 1 and 4 seconds, and then says what is wrong, as `host-not-started` does. The count starts again after a host that was connected for a minute. A host that was stopped stays away.
- `host-not-started` says in the middle of the panel why no host started, where the log is, and offers to try again and to open the log. The button says while it tries.
- `host-version` says which side is the older one, in the middle of the panel, or in the banner when a session is open.

## How to get to it (user POV)

- Start the application. Without a host it starts the one that `JADE_HOST_PROGRAM` names, or the one inside the installed application.
- `jade stop` in a terminal takes the host away, and `jade serve` brings one back. `kill -9` with the number in `host.lock` of the state directory is a crash.
- Until `devenv tasks run application:host` has built the program of the checkout, the application says that there is none and names that command. "Try again" finds it afterwards.

## Driving it with verify.ts

Preconditions: `devenv tasks run application:scripted-host` built the host of the tests. Every host has a state directory of its own under `/tmp`, and ends when that goes.

- `host-sessions` and `host-settle`, with a real host. `application/test/host/main.tsx` is the application of a person, and refuses to open without a state directory under `/tmp`. Settling the last active session takes the scripted host away, until a file in `drafts` of its state directory has the text `Come back`. Here the application keeps its drafts in its data directory, so the shell writes the file.

  ```sh
  export JADE_STATE_DIRECTORY=$(mktemp -d /tmp/jaXXXXXX) JADE_HOST_PROGRAM="$PWD/target/debug/examples/scripted_host"
  rm -rf "$evidence/host"; mkdir "$JADE_STATE_DIRECTORY/drafts"
  (until ls "$evidence/host/"away-*.png; do sleep 1; done; echo "Come back" > "$JADE_STATE_DIRECTORY/drafts/call") > /dev/null 2>&1 &
  skills/verify-application/scripts/verify.ts drive "$evidence/host" --entry application/test/host/main.tsx <<'STEPS'
  await application.waitFor(`text:${t("sessionList.groups.settled")}`, { timeout: 30000 });
  await shot("sessions");
  await application.type(label("composer.prompt.label"), "Half a sentence");
  for (const project of ["Plugins", "Database"]) {
    await application.press(`text:${project}`);
    await application.keyboard.press("mod+k");
    await application.press(`role:option[${t("session.settle")}]`);
  }
  await application.waitFor(`text:${t("host.reconnecting")}`, { timeout: 30000 });
  await shot("away");
  await application.waitFor(`text:${t("host.reconnecting")}`, { timeout: 30000, state: "gone" });
  await shot("back");
  STEPS
  rm -rf "$JADE_STATE_DIRECTORY"; unset JADE_STATE_DIRECTORY JADE_HOST_PROGRAM
  ```

- `host-start` and `host-turn`, with the same variables. The model is one of Pi, which asks a question.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/host-turn" --entry application/test/host/main.tsx <<'STEPS'
  await application.waitFor(`text:${t("sessionList.groups.settled")}`, { timeout: 30000 });
  await application.keyboard.press("mod+n");
  await application.press("id:agentPicker");
  await application.press("id:group-pi");
  await application.press("id:model-pi/large");
  await application.keyboard.press("escape");
  await application.type(label("composer.prompt.label"), "Which way?");
  await application.keyboard.press("enter");
  await application.waitFor(label("request.dismiss"), { timeout: 30000 });
  await shot("asks");
  await application.press("role:button[yes]");
  await application.waitFor("text:Thank you.");
  await application.waitFor(label("composer.send"));
  await shot("ended");
  STEPS
  ```

- `host-turn` with the agents of the computer. Build `devenv tasks run application:host`, set `JADE_HOST_PROGRAM` to `target/host/debug/jade` and `JADE_STATE_DIRECTORY` to a folder under `/tmp`, and add a project with the event `addProject` of `application/test/host/window.tsx`. Each prompt costs money: pick the cheapest model, and give the agent a folder that holds nothing else. At the end run `target/host/debug/jade stop --state-directory "$JADE_STATE_DIRECTORY"`.

- `host-away`, `host-not-started` and `host-version`. The steps play the host of `application/test/host/application.tsx` with `application.host.send`. The line at the top left is of that window, and says what the host was asked.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/host-states" --everywhere --entry application/test/host/application.tsx <<'STEPS'
  const logFile = "/Users/person/.local/state/jade/logs/host.log";
  const say = (state) => application.host.send("state", state);
  await say({ kind: "notStarted", reason: "jade: the configuration: unknown key", logFile });
  expect(application.texts()).toContain(logFile);
  await shot("not-started");
  await application.press(`role:button[${t("host.tryAgain")}]`);
  expect(application.shows(`role:button[${t("host.trying")}]`)).toBe(true);
  await say({ kind: "versionNotSupported", application: { minimum: 2, maximum: 2 }, host: { minimum: 1, maximum: 1 } });
  await application.waitFor(`text:${t("host.older.title")}`);
  await shot("older");
  await say({ kind: "connected" });
  await application.host.send("lists", { projects: [], sessions: [] });
  await say({ kind: "reconnecting", logFile });
  expect(application.shows(`text:${t("host.reconnecting")}`)).toBe(false);
  await application.waitFor(`text:${t("host.reconnecting")}`);
  await shot("away");
  STEPS
  ```

## Gotchas

- `main.tsx` uses the sessions of the directory in `JADE_STATE_DIRECTORY`. The shell of the main checkout names the one of the copy in development, which lasts, so set another one for a run.
- `verify.ts` does not drive a package, because NSH leaves the test agent out of it. `devenv tasks run application:install --input trial=<folder>` installs one to look at (`README.md`).
- The path of a socket has at most 104 bytes on macOS, so a state directory in the folder that `mktemp -d` picks by itself is too long.
- The scripted agent gives no titles, so its sessions are told apart by their projects.
- "Open the log" opens the application that the Mac has for such a file, on the screen. Do not press it with a real host.
