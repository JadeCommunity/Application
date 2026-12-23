---
name: application-nsh
description: How the Jade application and its packages are built on NSH, with the MCP server of NSH, nsh/base, the Bun workspace, components and their classes, icons and the future jade-client crate. Load before writing, changing or reviewing code in application/ or packages/.
---

# The application on NSH

## NSH

- Before writing or changing NSH code, read the page of each element, module or guide you use with the `docs` tool of the `nsh` MCP server (`mcp__nsh__docs`, with a `topic` such as `button` or `layout`), and follow it. The server serves the release that `https://mcp.nsh.dev/health` reports, which can be older than the NSH of `nsh.json`. Where they differ, the types that NSH generates in `application/src/.nsh/types/nsh` and `nsh check` decide.
- Use the element of `nsh/base` whenever one exists and does the job, before writing one: a `Button`, a `Tooltip`, an `Input`, a `ResizablePanelGroup`. Its look stays ours, through our classes.
- Use the signals of NSH for what a view shows. Use Effect 4 for services, typed errors and work that can be cancelled.
- A component's body runs once. A class or a value that depends on a signal is read in a function, so that it follows the signal.
- The design skills of Interfaces (D-0113) write their examples for the web. Check a prop or a class against the documentation of NSH before using it.

## Workspace

- The repository is a Bun workspace: `application/` and the packages in `packages/`. The `catalog` of the root `package.json` holds the version of each shared dependency, and a package names it with `"catalog:"`. Add a dependency with `bun add` in the package that uses it, and keep its version in the catalog.
- `nsh.json` is at the root of the repository. Its entry is `application/src/index.tsx`, and its theme `application/theme.json`.
- `application/` (`@jade/application`) is the application.
- `packages/components` (`@jade/components`) holds the generic components, such as `Icon`, `IconButton`, `SearchField` and `Tooltip`, which know nothing of sessions or hosts. NSH compiles the TSX it exports from `src/`, so it has no build. Import a component as `@jade/components/<name>`.
- `packages/icons` (`@jade/icons`) exports each Lucide icon as a character of the Lucide font, such as `squarePenIcon`, and the font itself as `@jade/icons/lucide.woff2`. It builds to `dist/`.
- `packages/lint` (`@jade/lint`) is the oxlint plugin `slopblock`, with the rules of the project that oxlint lacks, such as `no-abbreviations`.

## Application

- `application/src/index.tsx` mounts the window. The shell of the window, with its layout, the sidebar and its motion, is the template `shell`. `src/application.tsx` does the work of a page: it fills the shell with the sidebar and the session panel, and gives them the sessions. The sessions' data, state and types are in `src/sessions/`.
- Name files and folders in lower case with hyphens, such as `session-row`.

## Components

- A component is a folder in kebab case with two files. `index.tsx` exports one named component. `classes.ts` exports `<component>Classes`, such as `iconButtonClasses`, made with `tv` from `tailwind-variants/lite`.
- The component calls its classes inside its body, in a function, so that they follow the signals they read: `const classes = () => iconButtonClasses({ variant: properties.variant });`. A plain call would freeze them. The outermost slot is `base`, and it takes the `class` that a parent may pass: `classes().base({ class: properties.class })`. tailwind-variants drops a `class` given to the function itself when it has slots. Every component of `@jade/components` accepts `class`, and so does a component of the application when a parent has a reason to place it.
- Every class string goes in `classes.ts`, and a condition is a variant there, not a `classList`. Values computed at run time stay in `style`.
- The properties of a component have the type `<Name>Properties` and the parameter `properties`.
- Generic components go in `packages/components/src/components/`. The application's own go in `application/src/components/`, sorted by size as in Atomic Design: `atoms` (the marks of a project and of an agent), `molecules` (a session row, the composer), `organisms` (the sidebar, the session panel) and `templates` (the shell). An organism uses molecules and atoms, and a molecule uses atoms. A template is a layout that receives its content, and a page fills a template with real data. `src/application.tsx` is the only page today, and the folder `pages` comes with the second screen.

## Icons

- `Icon` of `@jade/components` draws a character of `@jade/icons` in the font family `lucide`.
- The application registers the family with `import "@jade/icons/lucide.woff2"` in `application/src/index.tsx`. `src/generated.ts` of `@jade/icons`, with a constant per icon, is generated, and Git ignores it.
- The application imports `@jade/icons` from its `dist/`, so the packages are built before a check: `bun run build`. The first shell of a new worktree builds them.

## jade-client

- The screens are TSX. The one Rust crate will be `jade-client`, in `application/ext/jade-client`: the connection to a host, the state of the sessions, what TSX may import, and the native view that runs the client side of a plugin (D-0111). It does not exist yet.
- Keep NSH out of the connection and the sessions of `jade-client`, so that they are tested without an interface.
- Every engine of the process can reach the Rust modules of the application, the engine of a plugin included. A module that a plugin must not use refuses every engine after the first one that claims it (D-0112).
- Load `jade-rust` before writing its Rust.
