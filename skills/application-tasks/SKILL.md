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
- `application:test`: `nsh test` on `application.test.tsx`, `header.test.tsx`, `conversation.test.tsx`, `sides.test.tsx`, `views/view-panel.test.tsx`, `themes/apply.test.tsx`, `components/segmented-list.test.tsx`, `commands/command-center.test.tsx`, `host/application.test.tsx`, both tests in `links/`, the thirteen in `sessions/` and the three in `settings/`, all in `application/test/`, after the build. `nsh test` takes one file, so a new test file is one more command.
- `application:packages-check`: `bun run check`, which type checks each package, after the build.
- `application:packages-test`: `bun run test`, which runs the tests of each package and those of `application/scripts/`, after the build.
- `application:rust-format`: `cargo fmt --check`.
- `application:rust-lint`: Clippy on the Cargo workspace, with every warning an error.
- `application:rust-test`: `cargo gc test`, after `application:scripted-host`.
- `application:scripted-host`: builds `examples/scripted_host` of `jade-client`, a real host with the scripted agent of Host and with sessions in each state.
- `application:host-test`: `nsh test` on `connection.test.tsx`, `requests.test.tsx`, `lists.test.tsx`, `open-session.test.tsx`, `main.test.tsx`, `conversation.test.tsx`, `no-host.test.tsx` and `no-program.test.tsx` in `application/test/host/`, against the scripted host, a program that ends at once and a program that is not there. It gives each a state directory of its own. Run these only with it: they import `own-state.ts`, which stops them without one, because they would use the sessions of the person. `application.test.tsx` beside them plays the host itself, and runs with `application:test`.
- `application:host`: builds the `jade` that the application starts in development. No check needs it.
- `application:install`: installs the commit that is checked out as the Jade that the person works in, only from `main` and only when they ask (`README.md`). To try the package itself, use `--input trial=<folder>` with a folder under `/tmp`, which touches nothing of the person. `application/scripts/install/` puts the build in its place and restarts the host when no session works.

`devenv tasks run application:format application:lint application:check application:test application:packages-check application:packages-test application:rust-format application:rust-lint application:rust-test application:host-test` runs every check. CI runs them all, on Linux for a pull request and also on macOS after a merge (D-0079).

The Rust makes the first run of some commands slow in a new checkout. On the owner's Mac, `nsh check` took 18 s, the first `nsh test` 36 s more, and the first one with `--target macos` 57 s more, with the crates that kache had from other checkouts. With an empty kache they took 79, 318 and 208 s. `target/` then holds 8.5 GB with the Rust tests, and about 1.3 GB of them are not shared with kache.

`nsh run --target macos` opens the window for a person and reloads it on each change. It never exits, so an agent uses `verify-application` to open the application, use it and take pictures.

## Git hooks

- Before a commit, the hooks run oxfmt, oxlint and `nsh check` on what changed, and rustfmt, clippy and shellcheck on their files. The hook of `nsh check` builds the packages first.
- When oxfmt changes a file, the commit stops: stage the file and commit again. Never skip the hooks.

## Tests

- The application's tests are in `application/test/`, never in `src/`. A folder of `test/` has the name of the folder of `src/` that it covers. A component of `@jade/components` that needs a test has it in `test/components/`, because only `nsh test` can draw it. `nsh test` runs them headless.
- `application/test/window.test.tsx` opens the real window, for what NSH does not tell without one, such as a text that is cut. Run it with `nsh test application/test/window.test.tsx --target macos --headless`. It writes its captures to `.nsh/` in the current folder, which must exist.
- A package's tests are in its `test/` folder, and `bun test` runs them.
- The tests of `jade-client` are beside its modules, and `tests/scenarios.rs` starts real hosts as processes. A scripted host ends when its state directory goes, so a test that fails leaves none behind.

## Lint and format

- oxfmt and oxlint come from `package.json`, and Bun installs them when a shell starts.
- oxfmt formats with `.oxfmtrc.json`: tabs, lines of 120 columns, sorted imports, and Tailwind classes sorted in `class`, `contentClass` and calls of `tv`.
- oxlint lints with `.oxlintrc.json`, with type information and the `slopblock` rules of `@jade/lint`. A warning fails the check.
- Change a rule only when it is wrong for NSH, and say why.
