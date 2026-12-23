# Composer

The composer under the transcript takes a message and adds it to the open session.

## Sub-features

- `composer-send` adds the message to the transcript and empties the field.
- `composer-empty` keeps Send disabled while the field has only spaces.

## How to get to it (user POV)

- Press the field at the bottom of the panel, type, and press the button with the arrow.
- Press Return in the field.

## Driving it with verify.ts

Preconditions: a session is open.

- `composer-empty` and `composer-send` with the button.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-send" --everywhere <<'STEPS'
  const prompt = label("composer.prompt.label");
  expect(application.enabled(label("composer.send"))).toBe(false);
  await shot("empty");
  await application.type(prompt, "Keep it open");
  await shot("written");
  await application.press(label("composer.send"));
  await application.waitFor("text:Keep it open");
  expect([application.value(prompt), application.enabled(label("composer.send"))]).toEqual(["", false]);
  await shot("sent");
  STEPS
  ```

- `composer-send` with Return.

  ```sh
  skills/verify-application/scripts/verify.ts drive "$evidence/composer-return" <<'STEPS'
  const prompt = label("composer.prompt.label");
  await application.type(prompt, "Keep it open");
  await application.submit(prompt);
  expect(application.value(prompt)).toBe("");
  expect(application.count("text:Keep it open")).toBe(1);
  await shot("sent");
  STEPS
  ```

## Gotchas

- While the field holds a text, `text:` also matches the field. Check that the field is empty before you count the message.
- No agent answers. The sessions are samples until `jade-client` exists.
