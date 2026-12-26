# Fields and focus

A press anywhere in the search field or the composer puts the caret in it. Each one shows when the pointer is over it and when it has the focus, and every other control shows a ring when Tab reaches it.

Code: `packages/components/src/components/search-field`, `packages/components/src/components/text-field`.

## Sub-features

- `field-press` focuses the input from the icon, the padding or the texts of the field. A button in the field keeps its own press.
- `field-hover` makes the edge of the field stronger under the pointer.
- `field-focus` gives the edge the mint and adds a soft mint ring while the input has the focus, also after a press. Nothing moves.
- `focus-ring` draws a mint ring around the button or the session that the keyboard reached. A press draws none.

## How to get to it (user POV)

- Move the pointer over a field, and press its icon or its empty part.
- Press Tab and Shift+Tab to go through the controls, in the order of the window. The list of the sessions is one stop, and the arrows move in it.

## Driving it with verify.ts

Preconditions: the sidebar is open.

- `field-hover`, `field-press` and `field-focus`. The press lands on the padding of the field, and what is typed goes in it.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/fields" --everywhere <<'STEPS'
  const search = label("sessionList.search.label");
  const prompt = label("composer.prompt.label");
  const edge = (field) => application.viewStyle(field).borderColors[0];
  for (const [field, input, place] of [["id:searchField", search, "id:searchField"], ["id:composer", prompt, "id:composer"]]) {
    const edges = [edge(field)];
    await application.hover(input);
    edges.push(edge(field));
    await shot(`${field.slice(3)}-hover`);
    await application.press(place, { position: { x: 4, y: 14 } });
    await application.hover("text:/");
    edges.push(edge(field));
    await shot(`${field.slice(3)}-focus`);
    expect(new Set(edges).size).toBe(3);
    await application.keyboard.press("t");
    expect(application.value(input)).toBe("t");
  }
  STEPS
  ```

- `focus-ring`. From the composer, Tab goes to Send, to the model and to the mode, starts again at the button that hides the sidebar and comes back to Send. Look for one ring in each picture but `send`, which Gotchas explains.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/focus-ring" --dark <<'STEPS'
  await application.press("text:Update the threat model");
  await application.type(label("composer.prompt.label"), "Go on");
  for (const stop of ["send", "model", "mode", "hide", "search", "session", "settings", "composer", "send-again"]) {
    await application.keyboard.press("tab");
    await shot(stop);
  }
  STEPS
  ```

## Gotchas

- The first Tab out of a field that was pressed moves the focus but draws no ring in the real window, as `send` shows. NSH still counts the pointer as the last input there, also in an application with only an `Input` and a `Button`. From the next Tab on, every stop has its ring. Whether a real keyboard does the same is not known.
- `viewStyle` gives the edge of a field and not the ring of a button, so only a picture proves `focus-ring`.
- Tab does not stop at the edge of the sidebar on macOS.
- `nsh test` cannot read the shape of the pointer. Look at it by hand.
