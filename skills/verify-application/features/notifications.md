# Tray and notifications

Closing the window hides it, and the application goes on in the tray, which is the right end of the menu bar on macOS. While no window of Jade has the keyboard, a notification tells the person that an agent asks for something, finished or failed. A press of it opens the window on that session (D-0051).

Code: `application/src/notifications`, `application/src/tray`.

## Sub-features

- `tray-close` hides the window with its button or Command+W, and closes the settings with it. What is in the window is the same when it comes back.
- `tray-menu` opens the window, lists the sessions that wait for the person, and quits. The icon has a dot while one waits.
- `tray-login` starts the application in the tray at login, without its window. It is off at first.
- `notify-asks` and `notify-ends` tell of a permission, a question, a turn that finished and a turn that failed. A turn that the person stopped, a turn that a queued message follows and what was there at the start tell nothing.
- `notify-press` opens the session with the request in sight. It never answers.
- `notify-several` gives two sessions of one moment a notification each, with one sound. Three or more share one, and a press opens the first of them that waits or failed.
- `notify-withdraw` takes a notification away when another client answers, the agent works again, the session is settled or deleted, or the person opens it.
- `notify-permission` has macOS ask as the person leaves an agent that works for the first time.
- `notify-settings` turns each event and the sound on and off, and says when macOS shows nothing, with a button that opens System Settings.
- `notification-woken` tells that the host paused a session that others woke too often, from any depth, with the same switch as a failure.
- `notification-started` tells of what a session asks that an agent started, from any depth, and not of the end of its turn. The one that started it is finished when none of them works any more. When it fails, that is told at once.

## How to get to it (user POV)

- Close the window with its button or Command+W. The icon in the menu bar, the one in the Dock, a notification and a `jade://` link bring it back.
- Quit with the menu of the tray, with Command+Q or from the Dock. The host and its agents go on.
- The settings have the page Notifications.

## Driving it with verify.ts

`nsh test` has no notifications of the system, so `application/test/notifications/window.tsx` writes in the storage what would show, and the test presses it. `application/test/notifications/notifications.test.tsx` has every rule above except those of the tray menu and of the login.

- `tray-close` and `notify-press`, in the real window:

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/notifications" --entry application/test/notifications/window.tsx <<'STEPS'
  const main = () => application.window("main").state();
  await application.window("main").pressClose();
  await application.waitUntil(() => main()?.visible === false);
  await application.host.send("ask", { session: "runner", request: "shell" });
  await application.waitUntil(() => (application.storage().calls ?? "").includes("session/runner"));
  console.log(application.storage().calls);
  await application.host.send("press", "session/runner");
  await application.waitUntil(() => main()?.visible === true);
  await application.wait(700);
  await shot("pressed");
  STEPS
  ```

- `notify-settings`:

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/notifications-settings" --everywhere <<'STEPS'
  await application.keyboard.press("mod+,");
  await application.press(`role:tab[${t("settings.notifications.title")}]`);
  await shot("notifications", "settings");
  STEPS
  ```

- The tray, the notifications of macOS and the login item need a package. Install one with `devenv tasks run application:install --input trial=$HOME/jade-trial` (`README.md`), because macOS refuses the notifications of an application under `/tmp`. It shows on the screen of the person, so do little with it, and end with what removes it:

  ```sh
  "$HOME/jade-trial/Jade Trial.app/Contents/Helpers/jade" stop --state-directory ~/jade-trial/state
  rm -r ~/jade-trial ~/Library/Application\ Support/community.jade.application.trial
  ```

  Turn "Open in the menu bar at login" off before that, because the login item belongs to the identifier and outlives the folder.

## Gotchas

- A window that is hidden still has a state. Ask for its `visible`.
- An event waits a second for others before it shows, and the question of macOS half a second after the last window lost the keyboard.
- The copy in development has the tray and no notifications, because macOS takes them only from a package. Its page in the settings says so.
- An application that quit before the person answered the question of macOS had no permission afterwards, and macOS did not ask again.
- While the screen is locked, `lifecycle()` is `background`, so events notify also with the window in front. The menu of the tray can still be read and pressed with `osascript` and System Events, and the windows cannot.
- macOS gives an application the notifications of its identifier, so every "Jade Trial" shares one permission.
