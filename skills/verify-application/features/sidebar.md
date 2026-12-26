# Sidebar

The sidebar lists the sessions beside the open one. The person hides and shows it, and drags its edge to resize it. The [view panel](view-panel.md) does the same at the right, with the same code.

Code: `application/src/components/templates/shell`.

## Sub-features

- `sidebar-hide` closes the sidebar, and the panel takes its room.
- `sidebar-show` opens it at the width it had.
- `sidebar-resize` follows the pointer between 220 and 400 points.
- `sidebar-reset` returns it to 300 points, and the line that resizes it goes with it.
- `sidebar-width-keys` makes it 20 points wider or narrower with Control+Command and an arrow, within the same limits, and says the new width to screen readers. A held key goes on.
- `sidebar-drag-close` closes it when its edge passes 110 points, at once.
- `sidebar-edge` shows a grip under the pointer.
- `sidebar-keyboard` moves the focus from the button that hides it to the one that shows it, and back. After a press of the pointer the composer has the caret, also when the sidebar had it.
- `sidebar-less-motion` fades it in place of the movement.

## How to get to it (user POV)

- Press the button at the top right of the sidebar to hide it, and the one beside the window's buttons to show it. Only these two have a motion.
- Press Command+B, or choose the command in the [command center](command-center.md), for both. The sidebar then changes at once.
- Drag the edge between the sidebar and the panel.
- Click the edge twice to reset it.
- Press Control+Command+Right to widen it and Control+Command+Left to narrow it, or choose either in the command center. Both exist only while it is open.
- Turn on Reduce motion in System Settings for the fade.

## Driving it with verify.ts

Preconditions: none.

- `sidebar-hide` and `sidebar-show`. The sidebar goes and comes back, and only one of the two buttons exists at a time.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sidebar-hide" --everywhere <<'STEPS'
  await shot("open");
  await application.press(label("sidebar.hide"));
  await application.waitFor("id:sidebar", { state: "gone" });
  expect([application.count(label("sidebar.show")), application.count(label("sidebar.hide"))]).toEqual([1, 0]);
  await shot("closed");
  await application.press(label("sidebar.show"));
  expect(application.layout("id:sidebar")).toMatchObject({ width: 300 });
  STEPS
  ```

- `sidebar-resize` and `sidebar-reset`. The width follows the drag, stops at both limits, and a double click returns it to 300.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sidebar-resize" <<'STEPS'
  const width = () => application.layout("id:sidebar")?.width;
  const widths = [width()];
  for (const x of [40, 200, -250]) {
    await application.drag(label("sidebar.resize"), { x });
    widths.push(width());
  }
  await shot("narrowest");
  await application.press(label("sidebar.resize"));
  await application.press(label("sidebar.resize"));
  await shot("reset");
  widths.push(width());
  console.log(widths.join(" "));
  expect(widths).toEqual([300, 340, 400, 220, 300]);
  STEPS
  ```

- `sidebar-reset` with a hand that moves in the second click. The line stays at the edge of the sidebar, whose handle begins 4 points before it. A run without the 700 ms would take the drag for a part of the double click.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sidebar-reset" --everywhere <<'STEPS'
  const edge = label("sidebar.resize");
  for (const x of [1, 2]) {
    await application.drag(edge, { x: 60 });
    await application.wait(700);
    await application.press(edge);
    await application.drag(edge, { x });
    await application.hover(edge);
    await application.wait(700);
    expect([application.layout("id:sidebar").width, application.layout(edge).x]).toEqual([300, 296]);
  }
  await shot("reset");
  STEPS
  ```

- `sidebar-drag-close`. The sidebar closes under the drag. The button opens it at the width it had before that drag.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sidebar-drag-close" <<'STEPS'
  await application.drag(label("sidebar.resize"), { x: 40 });
  await application.drag(label("sidebar.resize"), { x: -240 });
  await application.waitFor("id:sidebar", { state: "gone" });
  await shot("closed");
  await application.press(label("sidebar.show"));
  expect(application.layout("id:sidebar")).toMatchObject({ width: 340 });
  STEPS
  ```

- `sidebar-drag-close`, frame by frame. In one frame the sidebar and its room are there, and in the next one both are gone.

  ```sh
  skills/verify-application/scripts/verify.ts motion "$evidence/sidebar-drag-frames" --live --region 0,200,1200,400 <<'STEPS'
  await application.drag(label("sidebar.resize"), { x: -40 });
  await record("close", 100, () => application.drag(label("sidebar.resize"), { x: -150 }));
  STEPS
  ```

- `sidebar-width-keys`. The width goes in steps to both limits, the line goes with it, and the caret stays in the composer.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sidebar-width-keys" --everywhere <<'STEPS'
  const prompt = label("composer.prompt.label");
  await application.press(prompt);
  for (const [key, times, width] of [["right", 1, 320], ["right", 6, 400], ["left", 12, 220]]) {
    for (let time = 0; time < times; time += 1) await application.keyboard.press(`ctrl+cmd+${key}`);
    await application.wait(500);
    expect([application.layout("id:sidebar").width, application.layout(label("sidebar.resize")).x]).toEqual([width, width - 4]);
    await shot(`${width}`);
  }
  await application.keyboard.press("a");
  expect(application.value(prompt)).toBe("a");
  STEPS
  ```

- `sidebar-edge` and `sidebar-keyboard`. Look for the grip in the middle of the edge, and for one ring in each of the other two pictures.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sidebar-edge" --dark <<'STEPS'
  await application.hover(label("sidebar.resize"));
  await application.wait(300);
  await shot("grip");
  await application.press(label("sessionList.search.label"));
  await application.keyboard.press("shift+tab");
  for (const [button, state] of [["sidebar.show", "hidden"], ["sidebar.hide", "shown"]]) {
    await application.keyboard.press("space");
    await application.waitFor(label(button));
    await application.wait(500);
    await shot(state);
  }
  STEPS
  ```

- `sidebar-drag-close`, in one drag that comes back. The sidebar is there again at 220 and follows the pointer. Only `--quick` can hold a drag, so this has no picture.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sidebar-drag-back" --quick <<'STEPS'
  const width = () => application.layout("id:sidebar")?.width;
  const move = (by) => application.touch([{ id: 1, actions: [{ type: "move", position: { x: by, y: 300 } }] }]);
  await application.touch([{ id: 1, actions: [{ type: "down", target: label("sidebar.resize") }] }]);
  await move(-200);
  expect(application.count(label("sidebar.show"))).toBe(1);
  await move(-110);
  expect(width()).toBe(220);
  await move(4.5);
  await application.touch([{ id: 1, actions: [{ type: "up" }] }]);
  expect(width()).toBe(300);
  STEPS
  ```

- The motions of the buttons. The panel follows the sidebar, and both fade and move for the same time.

  ```sh
  skills/verify-application/scripts/verify.ts motion "$evidence/sidebar-motion" --region 0,0,420,300 <<'STEPS'
  await record("close", 250, () => application.press(label("sidebar.hide")));
  await record("open", 350, () => application.press(label("sidebar.show")));
  STEPS
  ```

- `sidebar-less-motion`. The sidebar fades where it is, and the panel moves after the fade.

  ```sh
  skills/verify-application/scripts/verify.ts motion "$evidence/sidebar-less-motion" --less-motion --region 0,0,420,300 <<'STEPS'
  await record("close", 250, () => application.press(label("sidebar.hide")));
  STEPS
  ```

## Gotchas

- The positions of `touch` count from the left of the edge's handle, a band of 9 points. With the sidebar at 300, a move to 4.5 puts the edge there again.
- The widths are those of the layout, which has the new width as soon as a motion starts. What is drawn shows only in a contact sheet.
- A double click is two presses within 500 ms. Put nothing between them.
