# Window

The window follows the language and the appearance of the system. Its own content goes up to the top edge, around the buttons of macOS.

Code: `application/src/components/molecules/panel-header`, `packages/components/src/components/tooltip`.

## Sub-features

- `window-buttons` shows close, minimize and zoom on the line of the top row, with nothing under them.
- `window-tooltips` names an icon button while the pointer rests on it, inside the window. It stays while something about the button changes, and follows its label, which `application/test/tooltips.test.tsx` proves. The keys of its command follow in gray, as the system writes them. Send has none.
- `window-press` darkens a button while it is held and shrinks it to 0.96 in 150 ms. With less motion it only darkens.
- `window-appearance` changes every color with the appearance of the system.
- `window-language` shows every text in English or Brazilian Portuguese.
- `window-size` keeps the layout whole down to 720 by 480 points, the smallest window.
- `window-place` opens the window with the size and in the place that the person left it.

## How to get to it (user POV)

- Look at the top left corner, with the sidebar open and closed.
- Rest the pointer on an icon button.
- Change the appearance or the language in System Settings.
- Drag a corner of the window.
- Close the application and open it again.

## Driving it with verify.ts

Preconditions: none. The buttons and the tooltips need the real window.

- `window-buttons`, `window-appearance` and `window-language`. The middle of the row is 30 points from the top, with the sidebar open and closed.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/window" --everywhere <<'STEPS'
  const middle = (selector) => {
    const frame = application.layout(selector);
    return frame.y + frame.height / 2;
  };
  expect([middle(label("sidebar.hide")), middle("text:/")]).toEqual([30, 30]);
  await shot("open");
  await application.press(label("sidebar.hide"));
  expect([middle(label("sidebar.show")), middle("text:/")]).toEqual([30, 30]);
  await shot("closed");
  STEPS
  ```

- `window-tooltips`.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/window-tooltips" --everywhere <<'STEPS'
  await application.press("text:Update the threat model");
  for (const key of ["sidebar.hide", "sessionList.newSession", "sessionList.settings", "composer.send"]) {
    await application.hover(label(key));
    await application.waitFor(`text:${t(key)}`);
    expect(application.texts().filter((text) => text.includes("⌘"))).toHaveLength(key === "composer.send" ? 0 : 1);
    await shot(key);
    await application.hover(label("composer.prompt.label"));
    await application.waitFor(`text:${t(key)}`, { state: "gone" });
  }
  STEPS
  ```

- `window-press`. Run it again with `--less-motion`, where the size stays.

  ```sh
  skills/verify-application/scripts/verify.ts motion "$evidence/window-press" --region 256,52,44,44 --live <<'STEPS'
  const button = label("sessionList.newSession");
  await application.hover(button);
  await application.wait(900);
  await record("held", 700, () => application.longPress(button));
  STEPS
  ```

- `window-size`, with the sidebar at its widest. Look for text that is cut and controls that overlap.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/window-size" <<'STEPS'
  await application.drag(label("sidebar.resize"), { x: 200 });
  for (const [width, height] of [[1440, 900], [720, 480]]) {
    await application.setViewport(width, height);
    expect(application.layout(label("composer.prompt.label"))).toMatchObject({ clipped: false });
    await shot(`${width}x${height}`);
  }
  STEPS
  ```

- `window-place`. NSH keeps it in the storage of the application, which `drive` starts empty. A test gives it instead: `opens the window where the person left it` in `application/test/application.test.tsx`.

## Gotchas

- The buttons are gray because the window is never the active one, so that it leaves the keyboard to the person.
- `--quick` has no window buttons and approximate text sizes, so it cannot prove this file.
- The title of the window is Jade, but nothing shows it.
- `nsh run` follows the languages of the machine. `drive` sets them.
