# Sidebar

The sidebar lists the sessions beside the open one. The person hides and shows it, and drags its edge to resize it.

## Sub-features

- `sidebar-hide` closes the sidebar, and the panel takes its room.
- `sidebar-show` opens it at the width it had.
- `sidebar-resize` follows the pointer between 220 and 400 points.
- `sidebar-reset` returns it to 260 points.
- `sidebar-drag-close` closes it when its edge passes 110 points.
- `sidebar-less-motion` fades it in place of the movement.

## How to get to it (user POV)

- Press the button at the top right of the sidebar to hide it, and the one beside the window's buttons to show it.
- Press Command+B, or choose the command in the [command center](command-center.md), for both. The sidebar then changes at once, without its motion.
- Drag the edge between the sidebar and the panel.
- Click the edge twice to reset it.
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
  expect(application.layout("id:sidebar")).toMatchObject({ width: 260 });
  STEPS
  ```

- `sidebar-resize` and `sidebar-reset`. The width follows the drag, stops at both limits, and a double click returns it to 260.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sidebar-resize" <<'STEPS'
  const width = () => application.layout("id:sidebar")?.width;
  const widths = [width()];
  for (const x of [60, 200, -250]) {
    await application.drag(label("sidebar.resize"), { x });
    widths.push(width());
  }
  await shot("narrowest");
  await application.press(label("sidebar.resize"));
  await application.press(label("sidebar.resize"));
  await shot("reset");
  widths.push(width());
  console.log(widths.join(" "));
  expect(widths).toEqual([260, 320, 400, 220, 260]);
  STEPS
  ```

- `sidebar-drag-close`. The sidebar closes under the drag, and opens at 220 with the button.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sidebar-drag-close" <<'STEPS'
  await application.drag(label("sidebar.resize"), { x: -160 });
  await application.waitFor("id:sidebar", { state: "gone" });
  await shot("closed");
  await application.press(label("sidebar.show"));
  expect(application.layout("id:sidebar")).toMatchObject({ width: 220 });
  STEPS
  ```

- `sidebar-drag-close`, in one drag that comes back. The sidebar opens at 220 and follows the pointer again. Only `--quick` can hold a drag, so this has no picture.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/sidebar-drag-back" --quick <<'STEPS'
  const width = () => application.layout("id:sidebar")?.width;
  const move = (by) => application.touch([{ id: 1, actions: [{ type: "move", position: { x: by, y: 300 } }] }]);
  await application.touch([{ id: 1, actions: [{ type: "down", target: label("sidebar.resize") }] }]);
  await move(-200);
  expect(application.count(label("sidebar.show"))).toBe(1);
  await move(-110);
  expect(width()).toBe(220);
  await move(44.5);
  await application.touch([{ id: 1, actions: [{ type: "up" }] }]);
  expect(width()).toBe(300);
  STEPS
  ```

- The motions. The panel follows the sidebar, and both fade and move for the same time.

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

- The positions of `touch` count from the left of the edge's handle, a band of 9 points. With the sidebar at 260, a move to 44.5 puts the edge at 300.
- The widths are those of the layout, which has the new width as soon as a motion starts. What is drawn shows only in a contact sheet.
- A double click is two presses within 500 ms. Put nothing between them.
- In a slowed reversal the tooltip of the button stays until the pointer moves. At normal speed it goes.
