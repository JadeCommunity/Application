# View panel

The panel at the right of a session shows views, such as files or a browser, each in a tab. Plugins will bring the views (M-0002), and Jade has none, so without the entry below there is no panel, no button and no command. It resizes, closes and moves as the [sidebar](sidebar.md) does.

## Sub-features

- `view-panel-none` leaves out the panel, its button and its command while no view is registered.
- `view-panel-open` shows the panel with its tabs, or with the list of views when it has none. With one view it opens that one.
- `view-panel-tabs` opens a view in a new tab with the +, also a second time, and closes a tab. The last one closes the panel.
- `view-panel-scroll` scrolls the tabs that do not fit, with a fade and a line where some are hidden. The + and the button that hides the panel stay.
- `view-panel-keyboard` goes through the tabs with the arrows, Home and End, and closes one with Delete.
- `view-panel-session` keeps the panel and the tabs of each session, and one width for all.
- `view-panel-missing` says that a view went away, and shows it again when it comes back.
- `view-panel-room` shows only the side that opened last in a window narrower than 860 points.

## How to get to it (user POV)

- Press the button at the right end of the title bar of the session, and the one at the right edge of the window to hide the panel. Only these two have a motion.
- Press Option+Command+B, or choose the command in the [command center](command-center.md), for both.
- Drag the edge between the session and the panel, and click it twice to reset it.
- Press the + in the panel, a tab, or the cross in a tab.
- Scroll the row of the tabs with a trackpad or a wheel.

## Driving it with verify.ts

Preconditions: `--entry application/test/views/window.tsx`, which registers three views. `one-view.tsx` beside it registers one.

- `view-panel-open`. Look at the window with no side, one side and both.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/view-panel" --everywhere --entry application/test/views/window.tsx <<'STEPS'
  await application.press(label("viewPanel.show"));
  expect(application.shows(`text:${t("viewPanel.choose")}`)).toBe(true);
  await shot("choose");
  await application.press("text:Files");
  expect(application.layout("id:viewPanel")).toMatchObject({ width: 440 });
  await shot("both");
  await application.press(label("sidebar.hide"));
  await application.waitFor("id:sidebar", { state: "gone" });
  await shot("right");
  await application.press(label("viewPanel.hide"));
  await application.waitFor("id:viewPanel", { state: "gone" });
  await shot("none");
  STEPS
  ```

- `view-panel-tabs` and `view-panel-scroll`, with 1, 3 and 12 tabs at 440 and at 320 points.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/view-panel-tabs" --entry application/test/views/window.tsx <<'STEPS'
  await application.press(label("viewPanel.show"));
  await application.press("text:Files");
  const others = ["Simulators and connected devices", ...Array.from({ length: 10 }, (_, index) => ["Browser", "Files"][index % 2])];
  for (const [index, view] of [undefined, ...others].entries()) {
    if (view) {
      await application.press(label("viewPanel.open"));
      await application.press(`role:menuitem[${view}]`);
    }
    if (![0, 2, 11].includes(index)) continue;
    for (const width of [440, 320]) {
      if (width === 320) await application.drag(label("viewPanel.resize"), { x: 120 });
      await application.hover(label("composer.prompt.label"));
      await application.wait(600);
      expect(application.layout(label("viewPanel.hide"))).toMatchObject({ x: 1164, clipped: false });
      await shot(`${index + 1}-tabs-${width}`);
    }
    await application.press(label("viewPanel.resize"));
    await application.press(label("viewPanel.resize"));
  }
  STEPS
  ```

- `view-panel-keyboard`. Look for one ring in each picture: on the first view, on its tab, on the second tab and on the button that shows the panel.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/view-panel-keyboard" --dark --entry application/test/views/window.tsx <<'STEPS'
  const press = async (name, ...keys) => {
    for (const key of keys) await application.keyboard.press(key);
    await application.wait(500);
    await shot(name);
  };
  await application.press(label("composer.prompt.label"));
  await press("choice", "mod+alt+b", "tab", "tab", "tab");
  await press("tab", "enter");
  await press("second-tab", "tab", "space", "down", "enter");
  await press("closed", "backspace", "delete");
  expect(application.count(label("viewPanel.show"))).toBe(1);
  STEPS
  ```

- `view-panel-session` and `view-panel-missing`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/view-panel-session" --everywhere --entry application/test/views/window.tsx <<'STEPS'
  await application.press(label("viewPanel.show"));
  await application.press("text:Files");
  await application.type("label:Find a file", "shell");
  await application.press("text:Run plugins in JavaScript");
  expect(application.count("id:viewPanel")).toBe(0);
  await application.press("text:Draw the shell on NSH");
  expect(application.value("label:Find a file")).toBe("shell");
  for (const view of ["Browser", "Simulators and connected devices"]) {
    await application.press(label("viewPanel.open"));
    await application.press(`role:menuitem[${view}]`);
  }
  await application.press("text:Stop the browser");
  await application.press("role:tab[Browser]");
  await application.waitFor(`text:${t("viewPanel.missing")}`);
  await shot("missing");
  STEPS
  ```

- `view-panel-room`. The conversation keeps its 311 points.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/view-panel-room" --everywhere --entry application/test/views/window.tsx <<'STEPS'
  const shown = () => ["sidebar.hide", "viewPanel.hide"].map((key) => application.count(label(key)));
  await application.press(label("viewPanel.show"));
  await application.press("text:Files");
  await application.setViewport(860, 600);
  expect(shown()).toEqual([1, 1]);
  await shot("860");
  await application.setViewport(720, 480);
  expect(shown()).toEqual([0, 1]);
  await shot("720-panel");
  await application.press(label("sidebar.show"));
  await application.wait(500);
  expect(shown()).toEqual([1, 0]);
  await shot("720-sidebar");
  STEPS
  ```

- The motions of the buttons. The tabs stay whole while the session moves over them.

  ```sh
  skills/verify-application/scripts/verify.ts motion "$evidence/view-panel-motion" --region 500,0,700,300 --entry application/test/views/window.tsx <<'STEPS'
  await application.press(label("viewPanel.show"));
  await application.press("text:Files");
  await record("hide", 250, () => application.press(label("viewPanel.hide")));
  await record("show", 350, () => application.press(label("viewPanel.show")));
  STEPS
  ```

## Gotchas

- A click of the person anywhere on the machine closes an open menu, also in a window off the screen. When an entry of the + is not found, run the recipe again.
- A tab and the view in it have the same label, so select a tab with `role:tab[Files]` and an entry of the + with `role:menuitem[Files]`.
- The second tab of a view has a number in its title, such as `Files 2`. A tab keeps its number while others close.
- `text:` finds nothing in a tab that is not in front, although its view stays drawn.
- `wheel` works only with `--quick`, and no step can drag the window by its title bar. Try both by hand.
