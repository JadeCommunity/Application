# Application

The Jade application for macOS, iOS and Android, written in TSX on NSH (https://nsh.dev, D-0111). It is a Bun workspace with the application in `application/` and its packages in `packages/`, and a Cargo workspace with `jade-client` and `jade-phone` in `application/ext/`. It is one of the repositories of the Jade workspace.

- Write code, comments, commit messages, file names and documentation in English.
- Never abbreviate a word in a name the project defines: `configuration`, not `conf`.
- Before writing or changing NSH code, read what you use with the `docs` tool of the `nsh` MCP server, and follow it.
- Use the element of `nsh/base` whenever one exists and does the job, before writing one.
- Create and remove worktrees only with the `worktree_create` and `worktree_remove` tools.
- Do not commit or push unless the person asks. A subagent that carries out a task commits, pushes its branch and opens a pull request, and never merges (D-0072).
- Record the work in the planning database: a task for each piece of work, a decision for each choice of the owner.
- Before finishing, run `devenv tasks run application:format application:lint application:check application:test application:packages-check application:packages-test`, and after a change in `application/ext/` or `Cargo.toml` also `application:rust-format application:rust-lint application:rust-test application:host-test`. Checks pass without warnings, and the Git hooks are never skipped.

## Skills

Load a skill before the work it covers:

| Skill                    | Work                                           |
| ------------------------ | ---------------------------------------------- |
| `application-nsh`        | code in `application/` or `packages/`          |
| `application-tasks`      | checks, tests, lint, format and hooks          |
| `verify-application`     | opening, using or looking at the application   |
| `better-*` of Interfaces | designing or changing a view                   |
| `interface-review`       | the end of interface work, on the change       |
| `jade-rust`              | Rust in `application/ext/`                     |
| `jade-code`              | writing or reviewing code                      |
| `jade-tooling`           | devenv files, tasks, tools and skills          |
| `jade-workflow`          | a worktree, a commit, a push or a pull request |
| `jade-planning`          | a record of the planning database              |
| `humanizer`              | Markdown, a commit body or a pull request      |

The skill list hides `interface-review`, so read `.agents/skills/interface-review/SKILL.md`.
