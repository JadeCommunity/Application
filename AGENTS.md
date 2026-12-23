# Application

The Jade application for macOS, iOS and Android, written in TSX on NSH (https://nsh.dev, D-0111). It is one of the repositories of the Jade workspace. The workspace rules are in `../AGENTS.md`.

## Language

- Write code, identifiers, comments, commit messages, file names and documentation in English.

## Markdown

- Load the humanizer skill (`.agents/skills/humanizer`, from https://github.com/blader/humanizer) before writing or editing Markdown: documentation, decisions, pull request descriptions and comments in files.

## Naming

- Never abbreviate words in names of things the project defines: variables, functions, types, modules, files and directories.
- Use full words: `configuration` not `conf`, `application` not `app`, `response` not `res`, `request` not `req`, `error` not `err`, `context` not `ctx`, `repository` not `repo`, `database` not `db`, `identifier` not `id`, `message` not `msg`, `temporary` not `tmp`, `index` not `idx`, `count` not `cnt`, `buffer` not `buf`, `information` not `info`, `utilities` not `utils`.
- Names required by a language, tool or protocol keep their spelling, such as `impl`, `fmt`, `HTTP` and `URL`.

## Code

- Write idiomatic code for the language in use: its naming conventions, layout, error handling and standard tooling.
- Prefer composition over inheritance. Build behaviour from small units and shared interfaces.
- Borrow instead of copying. Avoid unnecessary allocations. Reserve capacity when the size is known.
- Ask before adding complex or unusual code for small performance gains.
- Do not silence warnings. Fix them. If a suppression is unavoidable, keep its scope narrow and explain it in a comment.
- Add comments only where they explain a non-obvious decision, invariant or workaround. Do not restate the code.
- Separate logical groups within a function with blank lines.

## Workspace

- The repository is a Bun workspace: `application/` and the packages in `packages/`. The `catalog` of the root `package.json` holds the version of each shared dependency, and a package names it with `"catalog:"`.
- `application/` (`@jade/application`) is the application on NSH.
- `packages/components` (`@jade/components`) holds the generic components, which know nothing of sessions or hosts: `Icon`, `IconButton` and `SearchField`. NSH compiles the TSX it exports from `src/`, so it has no build. Import a component as `@jade/components/<name>`.
- `packages/icons` (`@jade/icons`) exports each Lucide icon as a character of the Lucide font, such as `squarePenIcon`, and builds to `dist/`.
- `packages/lint` (`@jade/lint`) is the oxlint plugin `slopblock`, with the rules of the project that oxlint lacks, such as `no-abbreviations`.

## Components

- A component is a folder in kebab case with two files. `index.tsx` exports one named component. `classes.ts` exports `classes`, made with `tv` from `tailwind-variants/lite`.
- Every class string goes in `classes.ts`, and a condition is a variant there, not a `classList`. Values computed at run time stay in `style`.
- The properties of a component have the type `<Name>Properties` and the parameter `properties`.
- Generic components go in `packages/components/src/components/`. The application's own go in `application/src/components/`, sorted by size as in Atomic Design: `atoms` (the marks of a project and of an agent), `molecules` (a session row, the composer) and `organisms` (the sidebar, the session panel). An organism uses molecules and atoms, and a molecule uses atoms.

## Application

- The entry is `application/src/application.tsx`. It lays out the window and moves the sidebar, with the values of `src/motion.ts`. The sessions' data and types are in `src/sessions/`.
- Name files in lower case with hyphens, such as `session-row`.
- The screens are TSX. The one Rust crate will be `jade-client`, in `application/ext/jade-client`: the connection to a host, the state of the sessions, what TSX may import, and the native view that runs the client side of a plugin (D-0111). It does not exist yet.
- Keep NSH out of the connection and the sessions of `jade-client`, so that they are tested without an interface.
- Every engine of the process can reach the Rust modules of the application, the engine of a plugin included. A module that a plugin must not use refuses every engine after the first one that claims it (D-0112).
- Use the signals of NSH for what a view shows. Use Effect 4 for services, typed errors and work that can be cancelled.

## Tests

- The application's tests are in `application/test/`, never in `src/`. A folder of `test/` has the name of the folder of `src/` that it covers. `nsh test` runs them headless.
- `application/test/window.test.tsx` opens the real window. Run it with `nsh test application/test/window.test.tsx --target macos --headless`. It writes its captures to `.nsh/` in the current folder, which must exist.
- A package's tests are in its `test/` folder, and `bun test` runs them.

## Icons

- `Icon` of `@jade/components` draws a character of `@jade/icons` in the font family `lucide`.
- NSH bundles no asset from outside the application's folder, a symbolic link included. The build of `@jade/icons` therefore copies `lucide.woff2` from `lucide-static` to `application/assets/fonts/`, and generates `src/generated.ts` with a constant per icon. Git ignores both. `application/src/application.tsx` imports the font file, which registers the family.
- The application imports `@jade/icons` from its `dist/`, so the packages are built before a check: `bun run build`. The first shell of a new worktree builds them.

## Rust

- Run Cargo through cargo gc: `cargo gc build`, `cargo gc test`, `cargo gc clippy`.
- Load the rust-best-practices skill (`.agents/skills/rust-best-practices`) before writing or reviewing Rust.
- Do not write `unsafe` code. The lints of a crate are those of D-0014.

## Lint and format

- oxfmt formats with `.oxfmtrc.json`: tabs, lines of 120 columns, sorted imports, and Tailwind classes sorted in `class`, `contentClass` and calls of `tv`.
- oxlint lints with `.oxlintrc.json`, with type information and the `slopblock` rules of `@jade/lint`. A warning fails the check.
- Change a rule only when it is wrong for NSH, and say why.

## Tooling

- oxfmt and oxlint come from `package.json`, and Bun installs them when a shell starts. Add a dependency with `bun add` in the package that uses it, and keep its version in the root catalog.
- Run project tools through devenv: `devenv shell -- <command>`, or `devenv tasks run <task>` for reusable commands. The tasks of `devenv.nix` run from the root of the repository:
  - `application:build`: `bun run build`, which builds `@jade/icons`.
  - `application:format`: `oxfmt --check .`
  - `application:lint`: `oxlint --deny-warnings`, after the build.
  - `application:check`: `nsh check application`, after the build.
  - `application:test`: `nsh test application/test/application.test.tsx`, after the build.
  - `application:packages-check`: `bun run check`, which type checks each package, after the build.
  - `application:packages-test`: `bun run test`, which runs each package's tests, after the build.
- `devenv tasks run application:format application:lint application:check application:test application:packages-check application:packages-test` runs every check.
- Before a commit, the Git hooks run oxfmt, oxlint and `nsh check` on what changed, and rustfmt, clippy and shellcheck on their files. The hook of `nsh check` builds the packages first. When oxfmt changes a file, the commit stops: stage the file and commit again. Never skip the hooks.
- `nsh run application --target macos` opens the window and reloads it on each change.
- Reusable commands are devenv tasks (decision D-0008 in the Jade planning database). Do not add another task runner or package manager.
- Generated files (`.editorconfig`, `.rustfmt.toml`, `.pre-commit-config.yaml`, `.pi/mcp.json`, `.pi/extensions/`, `.agents/skills/`) come from the profiles that `devenv.yaml` imports from the Nix repository (`github:JadeCommunity/Nix`). Change the profile there, not the generated files. They are ignored by git.
- Skills are installed by devenv tasks with `bunx skills add`, outside CI only (T-0090). Their versions are pinned in `skills-lock.json`, which is committed. The design skills come from Interfaces (https://interfaces.dev/skills, D-0113). Load the ones that fit before designing or changing a view, such as `better-ui`, `better-layout`, `better-typography` or `better-motion`. Their examples are for the web, so check a prop or a class against the documentation of NSH.

## Worktrees

- Each task runs in its own agent session and its own worktree.
- Create worktrees with the `worktree_create` tool or `/worktree create <name>`, never with `git worktree add`. It runs `git twig new -b <name> <path> HEAD` and prepares the worktree's devenv shell.
- Remove worktrees with the `worktree_remove` tool or `/worktree remove <path>`, never by hand. It removes a worktree only when nothing would be lost.
- git twig copies only committed files. Commit `devenv.nix` and `devenv.lock` before creating worktrees that depend on them.

## Validation

- Before finishing a change, run the formatter, the linter and the tests through devenv. Checks must pass without warnings.
- Do not commit or push unless the person asks. A subagent that carries out a task commits in its worktree, pushes its branch and opens a pull request without asking, and never merges it (D-0072).

## Commits

- Write commit messages as Conventional Commits: `<type>(<scope>): <summary>`, with a type such as `feat`, `fix`, `docs` or `chore`. Start the summary with a capital letter.
- When a commit carries out a record of the planning database (`Database/` in the Jade workspace), put the record's identifier in the scope: `feat(T-0012): Sign in with a passkey`, `chore(D-0005): Install the humanizer skill`. Use the task when there is one, and otherwise the decision, refinement or epic that the change carries out. Leave the scope out when no record applies.
