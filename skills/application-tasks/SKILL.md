---
name: application-tasks
description: The devenv tasks, Git hooks, tests, lint and format of the Application repository. Load before running, changing or adding a check, a test, a lint or format rule or a hook, and when a commit stops.
---

# Checks of the application

## Tasks

The tasks of `devenv.nix` run from the root of the repository:

- `application:build`: `bun run build`, which builds `@jade/icons` and writes `application/theme.json`.
- `application:format`: `oxfmt --check .`
- `application:lint`: `oxlint --deny-warnings`, after `application:check`, which writes the types that oxlint reads.
- `application:check`: `nsh check`, after the build. `nsh check` succeeds with warnings, so the task and the hook fail on one, such as a text that one language of `locales/` lacks.
- `application:test`: `nsh test` on `application.test.tsx`, `header.test.tsx`, `conversation.test.tsx`, `sides.test.tsx`, `views/view-panel.test.tsx`, `themes/apply.test.tsx`, `commands/command-center.test.tsx`, both tests in `links/`, both in `sessions/` and both in `settings/`, all in `application/test/`, after the build. `nsh test` takes one file, so a new test file is one more command.
- `application:packages-check`: `bun run check`, which type checks each package, after the build.
- `application:packages-test`: `bun run test`, which runs each package's tests, after the build.

`devenv tasks run application:format application:lint application:check application:test application:packages-check application:packages-test` runs every check.

`nsh run --target macos` opens the window for a person and reloads it on each change. It never exits, so an agent uses `verify-application` to open the application, use it and take pictures.

## Git hooks

- Before a commit, the hooks run oxfmt, oxlint and `nsh check` on what changed, and rustfmt, clippy and shellcheck on their files. The hook of `nsh check` builds the packages first.
- When oxfmt changes a file, the commit stops: stage the file and commit again. Never skip the hooks.

## Tests

- The application's tests are in `application/test/`, never in `src/`. A folder of `test/` has the name of the folder of `src/` that it covers. `nsh test` runs them headless.
- `application/test/window.test.tsx` opens the real window, for what NSH does not tell without one, such as a text that is cut. Run it with `nsh test application/test/window.test.tsx --target macos --headless`. It writes its captures to `.nsh/` in the current folder, which must exist.
- A package's tests are in its `test/` folder, and `bun test` runs them.

## Lint and format

- oxfmt and oxlint come from `package.json`, and Bun installs them when a shell starts.
- oxfmt formats with `.oxfmtrc.json`: tabs, lines of 120 columns, sorted imports, and Tailwind classes sorted in `class`, `contentClass` and calls of `tv`.
- oxlint lints with `.oxlintrc.json`, with type information and the `slopblock` rules of `@jade/lint`. A warning fails the check.
- Change a rule only when it is wrong for NSH, and say why.
