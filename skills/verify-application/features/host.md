# Host

The application lists the sessions of the host of the computer, and starts one when none runs. It says when the host is away, when it did not start and when its version is not supported.

## Sub-features

- `host-sessions` lists the sessions of a real host, in their groups, as they change. A session without a title is "New session", and its host is "Local".
- `host-messages` says in place of the transcript that the messages do not show yet. The person can write, and the text stays, but nothing sends it. Under the composer is the project of the session alone, because nothing else can be chosen yet, and no session can start.
- `host-settle` settles a session on the host. Nothing offers to bring it back, and the command that would is dimmed, because the protocol has no method for it.
- `host-away` shows a banner under the header once the host has been away for 2 seconds, with a button that opens the log. It goes when the host is back. What the person reads and writes stays.
- `host-not-started` says in the middle of the panel why no host started, where the log is, and offers to try again and to open the log. The button says while it tries.
- `host-version` says which side is the older one, in the middle of the panel, or in the banner when a session is open.

## How to get to it (user POV)

- Start the application. Without a host it starts the one that `JADE_HOST_PROGRAM` names.
- `jade stop` in a terminal takes the host away, and `jade serve` brings one back.
- Until `devenv tasks run application:host` has built the program of the checkout, the application says that there is none and names that command. "Try again" finds it afterwards.

## Driving it with verify.ts

Preconditions: `devenv tasks run application:scripted-host` built the host of the tests. Every host has a state directory of its own under `/tmp`, and ends when that goes.

- `host-sessions`, `host-messages` and `host-settle`, with a real host. `application/test/host/main.tsx` is the application of a person, and refuses to open without a state directory under `/tmp`. Settling the last active session restarts the scripted host, which is then away for some 6 seconds.

  ```sh
  export JADE_STATE_DIRECTORY=$(mktemp -d /tmp/jaXXXXXX) JADE_HOST_PROGRAM="$PWD/target/debug/examples/scripted_host"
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

- Without `JADE_STATE_DIRECTORY`, `main.tsx` uses the real sessions of whoever runs it. The shell of a worktree sets it, and that of the main checkout does not.
- The path of a socket has at most 104 bytes on macOS, so a state directory in the folder that `mktemp -d` picks by itself is too long.
- The scripted agent gives no titles, so its sessions are told apart by their projects.
- "Open the log" opens the application that the Mac has for such a file, on the screen. Do not press it with a real host.
