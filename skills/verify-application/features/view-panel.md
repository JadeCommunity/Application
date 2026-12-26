# View panel

The panel at the right of a session shows views, such as files or a browser, each in a tab. Plugins will bring the views (M-0002), and Jade has none, so without the entry below there is no panel, no button and no command. It resizes, closes and moves as the [sidebar](sidebar.md) does.

Code: `application/src/components/organisms/started-panel`, `application/src/components/organisms/view-panel`, `application/src/components/organisms/view-tabs`, `application/src/views`.

## Sub-features

- `view-panel-none` leaves out the panel, its button and its command while no view is registered and no tab is open.
- `view-panel-open` shows the panel with its tabs, or with the list of views when it has none. With one view it opens that one.
- `view-panel-tabs` opens a view in a new tab with the +, also a second time, and closes a tab. The last one closes the panel.
- `view-panel-titles` shows the number of a tab whole beside a title that is cut. A tooltip has the whole title, and another one on the cross says which tab it closes.
- `view-panel-scroll` scrolls the tabs that do not fit, with a fade and a line where some are hidden. The + and the button that hides the panel stay.
- `view-panel-keyboard` goes through the tabs with the arrows, Home and End, and closes one with Delete.
- `view-panel-close` closes the tab in front with Command+W, wherever the keyboard is in the main window, also from the command center. The keyboard goes to the next tab when it was in the panel, and otherwise stays where it was. While the panel shows no tab, the keys close the window. A held Command+W closes one tab.
- `view-panel-caret` gives the caret back to the composer after a press that hides or shows the panel.
- `view-panel-session` keeps the panel and the tabs of each session, and one width for all. A new session has no panel, and what the person did in the others waits behind it.
- `view-panel-missing` says that a view went away, and shows it again when it comes back. The panel and its tabs stay also when no other view is left, without the +.
- `view-panel-room` narrows the panel to its 320 points before the conversation gets under 458, in a window smaller than 1200 or beside a wider sidebar. A drag of the edge can leave the conversation less, and it then keeps that. In a window narrower than 860 points only the side that opened last shows.
- `started-panel` has the sessions that the open one started, for a session that started others or that another one started: what each one does, for how long and at what cost, and what all of it cost. A session that another one started and that started none itself says so calmly. The finished ones are behind a line, and show at once when there are no others.
- `started-panel-open` opens a session with a press on its row, in the place of the open one, and the panel then has the sessions of that one. The path in the header leads back.
- `started-panel-answer` answers a permission and a question from there. One request is open, over the list, and "Answer" on another session opens that of it. The next one takes the place of an answered one, with the keyboard, and takes no answer for half a second.
- `started-panel-stop` ends the turn of one with the button of its row.

## How to get to it (user POV)

- Press the button at the right end of the title bar of the session, and the one at the right edge of the window to hide the panel. Only these two have a motion.
- Press Option+Command+B, or choose the command in the [command center](command-center.md), for both.
- Drag the edge between the session and the panel, and click it twice to reset it.
- Press Control+Shift+Command+Left to widen the panel and Control+Shift+Command+Right to narrow it, or choose either in the command center. The arrow says where the edge goes.
- Press the + in the panel, a tab, or the cross in a tab. Press Command+W, or choose Close the tab in the command center.
- Scroll the row of the tabs with a trackpad or a wheel.

## Driving it with verify.ts

Preconditions: `--entry application/test/views/window.tsx`, which registers three views. `one-view.tsx` beside it registers one, and `restarting-view.tsx` one that goes away for half a second.

- `view-panel-open`. Look at the window with no side, one side and both.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/view-panel" --everywhere --entry application/test/views/window.tsx <<'STEPS'
  await application.press(label("viewPanel.show"));
  expect(application.shows(`text:${t("emptyState.choose.title")}`)).toBe(true);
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
  await press("choice", "mod+alt+b", "tab", "tab", "tab", "tab", "tab", "tab", "tab");
  await press("tab", "enter");
  await press("second-tab", "tab", "space", "down", "enter");
  await press("closed", "backspace", "delete");
  expect(application.count(label("viewPanel.show"))).toBe(1);
  STEPS
  ```

- `view-panel-titles` and `view-panel-close`. In the first picture two tabs end in 2 and 3, and only the cross has a tooltip.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/view-panel-close" --everywhere --entry application/test/views/window.tsx <<'STEPS'
  const prompt = label("composer.prompt.label");
  const view = "Simulators and connected devices";
  const cross = t("viewTab.close").replace("%{title}", `${view} 3`);
  await application.press(label("viewPanel.show"));
  await application.press(`text:${view}`);
  for (let tab = 0; tab < 2; tab += 1) {
    await application.press(label("viewPanel.open"));
    await application.press(`role:menuitem[${view}]`);
  }
  await application.hover(`label:${cross}`);
  await application.waitFor(`text:${cross}`);
  await application.wait(600);
  expect([application.count(`text:${view} 3`), application.layout("text:3").clipped]).toEqual([0, false]);
  await shot("cross");
  await application.type(prompt, "a");
  await application.keyboard.press("mod+w");
  await application.keyboard.press("b");
  expect([application.count("role:tab"), application.value(prompt)]).toEqual([2, "ab"]);
  await application.press(`role:tab[${view}]`);
  for (const count of [1, 0]) {
    await application.keyboard.press("mod+w");
    expect(application.count("role:tab")).toBe(count);
  }
  expect(application.count("id:viewPanel")).toBe(0);
  await shot("closed");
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
  await application.keyboard.press("mod+n");
  expect([application.count("id:viewPanel"), application.count(label("viewPanel.show"))]).toEqual([0, 0]);
  await application.press("text:Draw the shell on NSH");
  expect(application.value("label:Find a file")).toBe("shell");
  for (const view of ["Browser", "Simulators and connected devices"]) {
    await application.press(label("viewPanel.open"));
    await application.press(`role:menuitem[${view}]`);
  }
  await application.press("text:Stop the browser");
  await application.press("role:tab[Browser]");
  await application.waitFor(`text:${t("emptyState.missing.title")}`);
  await shot("missing");
  STEPS
  ```

- `view-panel-missing` with the only view.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/view-panel-restart" --everywhere --entry application/test/views/restarting-view.tsx <<'STEPS'
  await application.press(label("viewPanel.show"));
  await application.press("text:Restart the notes");
  const parts = () => [application.count(`text:${t("emptyState.missing.title")}`), application.count("role:tab[Notes]"), application.count(label("viewPanel.open"))];
  await application.waitUntil(() => parts().join() === "1,1,0");
  await shot("away");
  await application.waitFor("text:Restart the notes");
  STEPS
  ```

- `view-panel-room`. The header of the conversation is 2 points narrower than the conversation, and 9 without the sidebar.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/view-panel-room" --everywhere --entry application/test/views/window.tsx <<'STEPS'
  const shown = () => ["sidebar.hide", "viewPanel.hide"].map((key) => application.count(label(key)));
  const widths = () => ["panelHeader", "viewPanel"].map((region) => application.layout(`id:${region}`).width);
  await application.press(label("viewPanel.show"));
  await application.press("text:Files");
  for (const [width, ...expected] of [[1200, 456, 440], [1140, 456, 380], [1000, 376, 320]]) {
    await application.setViewport(width, 600);
    expect(widths()).toEqual(expected);
  }
  await shot("1000");
  await application.setViewport(860, 600);
  expect(shown()).toEqual([1, 1]);
  await shot("860");
  await application.setViewport(720, 480);
  expect([shown(), widths()]).toEqual([[0, 1], [389, 320]]);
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

- `started-panel`, `started-panel-open` and `started-panel-answer`. Run it again with `--size 720x480`, where the panel has its least width.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/started-panel" --everywhere --entry application/test/sessions/levels.tsx <<'STEPS'
  await application.press("text:Round 6 of Jade >> nth=0");
  await application.keyboard.press("mod+alt+b");
  await application.wait(1200);
  await shot("permission");
  await application.press(`role:button[${t("started.answer")}]`);
  await application.wait(1200);
  await shot("question");
  await application.press("text:Release 0.6 >> nth=0");
  await application.keyboard.press("mod+alt+b");
  await application.press("id:startedItem >> text:Checks on Linux");
  await application.wait(1200);
  expect(application.count("id:startedItem")).toBe(1);
  await shot("one-further");
  STEPS
  ```

## Gotchas

- A click of the person anywhere on the machine closes an open menu, also in a window off the screen. When an entry of the + is not found, run the recipe again.
- A tab and the view in it have the same label, so select a tab with `role:tab[Files]` and an entry of the + with `role:menuitem[Files]`.
- The second tab of a view has a number in its title, such as `Files 2`. The name and the number are two texts, so `text:Files 2` finds nothing. A tab keeps its number while others close.
- `text:` finds nothing in a tab that is not in front, although its view stays drawn.
- `wheel` works only with `--quick`, and no step can drag the window by its title bar. Try both by hand.
