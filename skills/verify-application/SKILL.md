---
name: verify-application
description: Opens the Jade application on macOS, uses it as a person would and brings back evidence, such as pictures in both appearances and languages, a motion frame by frame as a contact sheet or a comparison before and after a change. Load before claiming that a view, a motion or an interaction of the application works, when reproducing a fault in it, and when a screen has to be looked at.
---

# Verify the application

`skills/verify-application/scripts/verify.ts` runs steps in an application that it opens itself and closes afterwards. Read [the feature map](features/README.md) for how to reach and prove each feature.

## Launch

From the root of a worktree of Application, in bash:

```sh
export PATH="$PWD/.devenv/profile/bin:$PATH"
evidence=/tmp/jade-evidence/T-0000
skills/verify-application/scripts/verify.ts doctor
```

The first run in a checkout builds the host of the application with its Rust, which takes from one to four minutes, and a change of the Rust builds a part of it again. So does the first run after a devenv task, in about 25 s, because the shell of devenv has other variables for the compiler.

Nothing has to be started: `drive` and `motion` open the application, wait until it is usable and close it. The entry is `application/src/samples.tsx`, whose data is `application/src/sessions/fixtures.ts`, so every run starts from the same four sessions and without a host. Never drive `application/src/main.tsx`: it is the application of the person, with their host and their sessions. [The page of the host](features/host.md) says how to drive one with a host of its own.

## Doctor

`doctor` changes nothing. It checks nsh, the age of the build, the permission to film windows and that the screen is unlocked, and lists every nsh session on the machine with whose it is. Run it first, and again when a result looks wrong.

## Run the recipes of a change

```sh
skills/verify-application/scripts/verify.ts recipes "$evidence" --changed
skills/verify-application/scripts/verify.ts recipes "$evidence" sidebar request-text
```

The first one takes the recipes of the feature map that the changes since `origin/main` can touch, with those that are not committed, and says why it takes each. A file belongs to the features whose code imports it, from the folders in the line `Code:` of the feature. A file that no feature imports brings every recipe. The second one takes features, behaviors or evidence folders by name, and `all` takes every one.

Six recipes run at once, each in an application of its own, in English and light. All 116 take about 5 minutes, and those of one feature mostly less than one. `--changed` adds the other language when `locales/` changed, and the other appearance when `application/src/themes/` did. `--languages`, `--appearances` and `--everywhere` add them by hand. Use them only when the change needs it. A recipe without `--everywhere` in its file stays in the one that it has.

It prints a line for each recipe, with the reason of one that failed, and exits with 1 then. Do not write a script of your own for this. The recipes with a host of their own do not run here: see [the page of the host](features/host.md).

## Drive

```sh
skills/verify-application/scripts/verify.ts drive "$evidence/sidebar" <<'STEPS'
await shot("open");
await application.press(label("sidebar.hide"));
await shot("closed");
STEPS
```

It writes `open-en-light.png` and `closed-en-light.png`. It runs once, in English and light, unless `--dark` or `--language pt-BR` says otherwise. That is enough for a layout. `--languages` runs it in both languages, when texts changed, `--appearances` in both appearances, when colors changed, and `--everywhere` in all four. Each one takes the whole time again. `--language pt-PT` takes the texts of `pt.yml`, as NSH does. `--size 900x600` and `--less-motion` set the window and the preference of the person. `--entry` opens another entry than `application/src/index.tsx`, such as one of `application/test/` with other data.

The steps are the body of a test, so they can go into `application/test/` later:

| Name                              | What it is                                                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `application`                     | The `App` of `nsh/test`: `press`, `type`, `hover`, `drag`, `keyboard.press`, `waitFor`, `layout`, `count`, `texts`. |
| `label("sidebar.hide")`           | The selector of the view with that text of `locales/` as its label, in the language of the run.                     |
| `t("sessionList.groups.working")` | The text itself, with the values of a second argument in it. Use it in `text:` selectors, never an English literal. |
| `shot("open")`                    | A picture of the main window, once it is quiet. `shot("open", "settings")` takes that of the settings.              |
| `expect`                          | A failed one fails the run, with the line of the step.                                                              |

With the settings open there are two windows. A selector finds views in both, a key goes to the window that has the keyboard, and `application.setViewport` sizes that one. `application.window("settings")` tells its state and presses its close button.

`console.log` prints. For a selector, prefer `label(...)`, then `id:` with a `testID`, then a text of the fixtures.

### Which way is enough

| Way               | Takes                                     | Enough for                                                                                                                                                       |
| ----------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--quick`         | 0.2 s                                     | State, texts, layout and what screen readers hear. It draws nothing and uses approximate text sizes.                                                             |
| Without an option | 1 to 3 s for each language and appearance | Everything a person sees or touches, in a real AppKit window off the screen: drag, hover, tooltips, native menus, the window's buttons, fonts and every picture. |
| `--attach`        | 0.5 s                                     | Many short looks at one application while you edit it.                                                                                                           |

Use `--quick` while you search for the steps, and run the same steps without it before you claim anything. A list once collapsed only in the real window while every test passed.

`application.touch`, `dragAndHold`, `wheel`, `openWithUrl`, `setLocaleSettings` and `keyboard.down` work only with `--quick`, because NSH does not have them for macOS. A drag in the real window goes in one straight line and ends, so a drag that comes back needs `touch`. Say so in the report.

### What VoiceOver gets on a phone

```sh
skills/verify-application/scripts/phone/read-answers.sh
```

NSH can draw a view on iOS and keep it from screen readers, and no test of `nsh test` sees that. This script opens a permission and a question in a simulator of its own, over the composer and in the sheet of the sessions, and fails when an answer or the command is missing in the tree that VoiceOver reads. Run it after a change of a request, of `ScrollRegion` or of the version of NSH. It took 2.5 minutes on the owner's Mac once the Rust for iOS was built. No check of CI runs it.

### A session that stays open

```sh
skills/verify-application/scripts/verify.ts start --language en
skills/verify-application/scripts/verify.ts drive "$evidence/look" --attach <<<'await shot("now");'
skills/verify-application/scripts/verify.ts stop
```

It keeps its state between runs and reloads when a file changes.

## A motion, frame by frame

```sh
skills/verify-application/scripts/verify.ts motion "$evidence/motion" --region 0,0,420,300 <<'STEPS'
await record("close", 250, () => application.press(label("sidebar.hide")));
await record("open", 350, () => application.press(label("sidebar.show")));
STEPS
```

Each `record(name, milliseconds, action)` becomes a contact sheet of 20 frames with their times. Give the length of the motion. The clock of the application stands still while each frame is taken, so the times are exact, however busy the Mac is. The first frame is the one before the action. `--region` is in points of the window. One motion takes about 10 s.

To turn a motion back halfway, move the clock between two presses of one `record`: `await application.clock.runFor(100)`.

`--live` films the window at its normal speed, for what happens during a drag or a long press. It needs the permission to film windows, and gets one frame alone while the screen of the Mac is locked.

## Before and after a change

```sh
skills/verify-application/scripts/verify.ts compare "$evidence/before" "$evidence/after"
```

Drive the same steps into both folders, the first before the change. It prints `same`, or how many pixels changed and where, and writes them in red to `after/differences/`. It exits with 1 when something changed. It leaves out what always moves, which `ALWAYS_MOVING` in `scripts/harness.ts` lists.

## Evidence

- Take a picture before and after the action, and print or `expect` the value that proves the result.
- Act as a person does, with presses, keys and drags. Do not call the state of the application.
- Look at the pictures before you say what they show.
- Report the command, the way it ran and the folder. Say what you did not run.

## Other sessions

The owner often has a window open from the main checkout, on port 8790, and other agents have theirs.

- Never run `nsh test --attach` without a port: it takes any session that runs. `drive --attach` uses the one that `start` opened.
- Never give `nsh run` a port that `doctor` lists: it replaces the session there.
- Never stop anything by name, with `pkill` or `killall`. `stop` ends the process that `start` opened, and nothing else.
- Never capture a window by its title. Every session has the same ones.

## Traps

- `nsh run` never exits, also with `--headless`. Use `start`. macOS has no `timeout` command, so give the tool that runs a command its limit.
- After a pull, an old `dist/` or `application/theme.json` shows an old application. `doctor` says so, and `bun run build` fixes it.
- `screencapture` fails until the window exists, and takes up to 0.6 s for each picture after that. Use `shot`, or `motion` for frames.
- A press of a person's mouse anywhere on the screen closes a list that a test has open, as it closes one of any application. When an open list goes away for no reason, run the steps again.
- While the screen of the Mac is locked, the window server gives no picture, and NSH draws one itself. That one lacks the window's buttons, and the glass of the composer hides its edge except at the corners. `drive` and `motion` then say so on their last line. States, texts and places are right in it, and a look is not.
- Command+C in the real window writes the clipboard of the person, and `application.clipboard()` stays empty. Copy a selection only with `--quick`.
- With `--live`, a purple badge covers the window's buttons. macOS draws it while a window is filmed.

## Cleanup

`drive` and `motion` clean up after themselves. Run `verify.ts stop` at the end when you used `start` or a run was killed. The evidence stays in its folder.
