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

## Application

- The screens are TSX. The one Rust crate is `jade-client`, in `ext/jade-client`: the connection to a host, the state of the sessions, what TSX may import, and the native view that runs the client side of a plugin (D-0111).
- Keep NSH out of the connection and the sessions of `jade-client`, so that they are tested without an interface.
- Every engine of the process can reach the Rust modules of the application, the engine of a plugin included. A module that a plugin must not use refuses every engine after the first one that claims it (D-0112).
- Use the signals of NSH for what a view shows. Use Effect 4 for services, typed errors and work that can be cancelled.

## Rust

- Run Cargo through cargo gc: `cargo gc build`, `cargo gc test`, `cargo gc clippy`.
- Load the rust-best-practices skill (`.agents/skills/rust-best-practices`) before writing or reviewing Rust.
- Do not write `unsafe` code. The lints of a crate are those of D-0014.

## Tooling

- Run project tools through devenv: `devenv shell -- <command>`, or `devenv tasks run <task>` for reusable commands.
- Reusable commands are devenv tasks (decision D-0008 in the Jade planning database). Do not add another task runner or package manager.
- Generated files (`.editorconfig`, `.rustfmt.toml`, `.pi/mcp.json`, `.pi/extensions/`, `.agents/skills/`) come from the profile that `devenv.yaml` imports from the Nix repository (`github:JadeCommunity/Nix`). Change the profile there, not the generated files. They are ignored by git.
- Skills are installed by devenv tasks with `bunx skills add`, outside CI only (T-0090). Their versions are pinned in `skills-lock.json`, which is committed. The design skills come from Interfaces (https://interfaces.dev/skills, D-0113). Load the ones that fit before designing or changing a view, such as `better-ui`, `better-layout` or `better-typography`. Their examples are for the web, so check a prop or a class against the documentation of NSH.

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
