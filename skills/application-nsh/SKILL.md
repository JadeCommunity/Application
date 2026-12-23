---
name: application-nsh
description: How the Jade application and its packages are built on NSH, with the MCP server of NSH, nsh/base, the Bun workspace, components and their classes, themes, icons and jade-client, the Rust that talks to a host. Also how a feature adds a command or a keyboard shortcut. Load before writing, changing or reviewing code in application/ or packages/.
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
- `nsh.json` is at the root of the repository. Its entry is `application/src/main.tsx`, and its theme `application/theme.json`, which the build writes.
- `application/` (`@jade/application`) is the application.
- `packages/components` (`@jade/components`) holds the generic components, such as `Icon`, `Button`, `IconButton`, `Field`, `SearchField`, `Select`, `Path` and `Tooltip`, which know nothing of sessions or hosts. NSH compiles the TSX it exports from `src/`, so it has no build. Import a component as `@jade/components/<name>`.
- `packages/icons` (`@jade/icons`) exports each Lucide icon as a character of the Lucide font, such as `squarePenIcon`, and the font itself as `@jade/icons/lucide.woff2`. It builds to `dist/`.
- `packages/lint` (`@jade/lint`) is the oxlint plugin `slopblock`, with the rules of the project that oxlint lacks, such as `no-abbreviations` and `require-squircle-corners`.

## Application

- There are two entries, and they differ only in where the sessions come from. `application/src/main.tsx` is the application of a person, with the host of their computer. `application/src/samples.tsx` has the sessions of `fixtures.ts` and no host, and it is the one for tests and for `verify-application`. Never open `main.tsx` in a test: it would start a host and show the sessions of whoever runs it. `src/window.tsx` mounts the window of both. The shell of the window, with its layout and title bars, is the template `shell`. `src/application.tsx` does the work of a page: it fills the shell with the session list, the conversation and the views beside it, and gives them the sessions. The sessions come from a `SessionSource` of `src/sessions/source.ts`: `host-source.ts` for a host and `samples.ts` for the samples. A new thing that a person does with a session goes into that type, so that both have it. `toSession` in `host-session.ts` is the one place where the model of the protocol becomes that of the screens. The data, the state and the types are there too, with what the person wrote and did not send in `drafts.ts`, and the groups and their order in `groups.ts`. `settlingOf` in `session.ts` says whether the person can settle a session or bring it back, for the row and for the command. A session keeps its own composer. What the person opens takes the caret there, from a row, a command or the command center, and what a link opens does not. It also keeps the place where the person left its transcript, and opens at the end when they left it there.
- `src/search.ts` decides what a search finds, for the session list and for the command center. Their rows take the corners from `src/components/row-look.ts`. The session list brings the row of whatever opens in sight, clears a search that hides it and unfolds the settled ones, so what opens a session only calls `openSession`.
- `src/navigation/state.ts` holds where the person is: the open session, which may be none, whether a new one is in front of it, whether the sidebar is open and the settled sessions are unfolded, the panel of each session with its tabs, and the settings with their page. A row, a notification or a link opens a session with its `openSession`. In a window without room for the sidebar and the panel, it says that only the one opened last is open, so read `sidebarOpen` and `panelOpen` and never the width of the window.
- A new session has its composer in the middle of the panel, and its first message takes that down to the bottom of the conversation (D-0138). The new session has the `identifier` of the session that it becomes, which is the `sharedElement` of both composers, so no other session can move one. Start it with `startSession` of the navigation, the only opening with a motion. `composer/arrival.ts` moves what NSH leaves out of a shared element.
- `createSide` in `templates/shell/side.ts` is what both sides of the window do: they follow the pointer, close from their edge, return to their first width and keep the keyboard on a button. Change it there, for both. In a small window the view panel narrows to its minimum before the conversation gets under `PANEL_KEPT_WIDTH`, which `sharedWidth` asks of a side. Only the buttons that hide and show a side have a motion, through `moveSide`. A drag, a shortcut and a command change a side at once. `application/test/sides.test.tsx` runs every test for each side.
- `molecules/panel-header` draws the top row of a panel, for the conversation and for the settings. `PANEL_HEADER_HEIGHT` in its `measures.ts` is the one number for the height. The title bars beside a panel and the place of the window's buttons follow it, so a window with a panel at its top takes `WINDOW_BUTTONS_OFFSET` and `SIDE_TITLE_BAR_HEIGHT` from there.
- `src/preferences/` holds what the person chose about the look and the language. `openPreferences` reads it before the window mounts and applies it, now and after each change, and is the only place that knows where it is kept. A value that cannot be used takes its default. `showAppearance` in `src/themes/appearance.ts` is the only place that calls `setColorScheme`, because NSH takes an appearance of our own for that of the system. It asks macOS instead, with `readSystemAppearance`.
- The settings are `organisms/settings`: two columns in a window of their own on a desktop (D-0137), and a list with a page over it on a phone. The pages are the same views in both, and only that file knows the form. `openSettings` of the navigation opens them and brings an open window to the front. The window is declared inside the main one, so that it closes with it. On a phone a sheet is always the system's, so never use the `Sheet` or the open list of `Select` of `nsh/base` there (D-0128). A page in `src/settings/` gives sections of settings, each with a title, a sentence that says what it changes and a control, and `organisms/settings-sections` draws the headings, the cards and the rows. A control stands beside its texts, and goes under them in a card narrower than 448 points. One that needs the whole width at any size, such as the pictures of the modes, says `wide`. `organisms/settings-navigation` is the list of the pages on a desktop, with their search. `findPages` in `src/settings/search.ts` finds a page by every text that it shows, so a setting with options also gives their names in `options`, and a page may give other names in `words`, as a command does. The control passes the `label` and the `describedBy` that it receives on to its component, so that screen readers read the title and the sentence. `settingsPageRegistry` in `src/settings/pages.ts` takes the pages that come from outside, and `themeRegistry` in `src/themes/installed.ts` the themes. Only tests register any today (M-0002).
- `viewRegistry` in `src/views/registry.ts` takes the views of the panel at the right, such as files or a browser (D-0127). Without a view and without a tab there is no panel, no button and no command for it. A view is drawn once for each tab and stays drawn while another tab, another session or a new one is in front, until its tab closes. That keeps what the person did in it, and costs its memory and its work all that time. Only tests register views today, in `application/test/views/` (M-0002).
- `capabilities` in `nsh.json` lists all that the TSX may reach outside of its engine, and NSH refuses the rest: the end of the application with its last window, windows, web pages in the browser, the one command that reads the appearance of macOS, and the variable `JADE_STATE_DIRECTORY`, which the tests of the host read. Rust has no such list. A feature that needs the network, files, the clipboard or another command adds the narrowest grant there. The refusal is in the log of `nsh run`, with the key to add.
- `src/host/link.ts` holds the state of the connection, and `notice` in it is what the person is told, which waits 2 seconds for a loss (D-0140). `molecules/host-banner` tells it above a conversation. `molecules/host-problem` takes the middle of the panel when there is no conversation and the host did not start or has another version. Their texts are in `src/host/texts.ts`.
- With a host the messages do not show and nothing is sent or started yet: `hasMessages` of the source is false until T-0126. Nor does a settled session come back, because `jade-protocol` has no method for it: `keepsState` of a session says so to `settlingOf`.
- `src/links/` opens what a `jade://` link names. Read its `README.md` before you change it: a link is input from anyone, so it never sends, saves or fetches, and `createLinks` is the one place that acts on it. It also asks before the person loses a text that they wrote.
- A screen, such as the session list or the conversation, draws only its content. The title bar, the surface under it, the frame around it and the buttons of the sides belong to the layout, because a phone draws its own header (D-0124).
- Name files and folders in lower case with hyphens, such as `session-row`.

## Commands and shortcuts

- What a person can do from anywhere is a command of `commandRegistry`, in `application/src/commands/registry.ts`. The command center lists the commands with the sessions, and gives them their keys (D-0126). A feature registers its own where its state is:

  ```tsx
  cleanup(
  	commandRegistry.register({
  		identifier: "sidebar.toggle",
  		icon: panelLeftIcon,
  		label: () => t(navigation.sidebarOpen() ? "sidebar.hide" : "sidebar.show"),
  		words: () => t("sidebar.words"),
  		shortcut: "mod+b",
  		run: () => navigation.setSidebarOpen(!navigation.sidebarOpen()),
  	}),
  );
  ```

- Write the keys of a command only in its `shortcut`, and never bind them with `keymap.bind` too. The registry throws when another command has the identifier or the keys. Command+K belongs to the command center. NSH fires a binding only in the window that made it, so these keys do nothing while the settings have the keyboard.
- A button that does what a command does shows its keys in its tooltip: `keys={commandKeys("sidebar.toggle")}` on an `IconButton` or a `Tooltip`. `commandKeys` reads them from the registry, so a button names its command and never writes keys (D-0136).
- Command+W is the command `viewPanel.closeTab` while the panel shows a tab. Without one, `application.tsx` closes the window with it, because macOS would also do that for the repeats of a held Command+W.
- A binding hears only a new press, unless it asks for `repeat`. What a held key could do by accident goes through one.
- A command that does nothing yet is not registered. One that cannot run at the moment says so in `available`, and shows dimmed.
- `label` is the text that the button of the same action has. `words` holds other names that a person may type, in one text of `locales/`, with the English ones in the other languages too.
- A command of Jade has no `group`. The group is the name of a plugin, for the plugin runtime of M-0002, which adds and removes its commands in the same registry. Only tests register such commands today, in `application/test/commands/window.tsx`.
- The command center closes before a command runs, so a command may open a dialog.

## Components

- A component is a folder in kebab case with two files. `index.tsx` exports one named component. `classes.ts` exports `<component>Classes`, such as `iconButtonClasses`, made with `tv` from `tailwind-variants/lite`.
- The component calls its classes inside its body, in a function, so that they follow the signals they read: `const classes = () => iconButtonClasses({ variant: properties.variant });`. A plain call would freeze them. The outermost slot is `base`, and it takes the `class` that a parent may pass: `classes().base({ class: properties.class })`. tailwind-variants drops a `class` given to the function itself when it has slots. Every component of `@jade/components` accepts `class`, and so does a component of the application when a parent has a reason to place it.
- Every class string goes in `classes.ts`, and a condition is a variant there, not a `classList`. Values computed at run time stay in `style`.
- Every place to type is a `Field` of `@jade/components`, as the search field and the composer are. It focuses its input on a press anywhere in it and shows hover and focus (D-0125), the focus with an edge in the accent (D-0131). Return submits and keeps the focus. On a desktop only a new press of it does, because the Return that opened a session goes on repeating in its composer while it is held. In a field of several lines, `returnStartsLine` leaves the sending to a button: use it for a text that the person did not write, such as that of a link. A field of several lines that is taller than what scrolls it keeps its caret in sight by itself. A field gives it a surface and what stands before and after the text, and a button in it keeps its own press.
- A message about the whole panel is a `Banner` of `@jade/components`, before the screen that it is about, so that it covers nothing. It takes one `action`, and a `close` when the person is the one who ends it.
- A button with words is a `Button` of `@jade/components`.
- A screen that scrolls takes Page Up and Page Down with `bindPageKeys` of `src/components/page-keys.ts`, except while a dialog covers it.
- A name that comes from data and stays on one line is a `SingleLine` of `@jade/components`. It tells when its end is cut, and the view around it then enables a `Tooltip` with the whole name.
- Every other control puts `focusRing` of `@jade/components/focus-ring` in its `base`, so that it shows the focus of the keyboard. A control that touches its neighbors or the edge of what clips it adds `focus-visible:-outline-offset-2`, which draws the ring inside.
- A button of `@jade/components` puts `pressScale` of `src/press-scale.ts` in its `base`, has a radius of 8 points, and is stronger while it is held (`active:bg-tertiary/25`) than under the pointer (`hover:bg-muted`). Rows do not shrink. A session row has `bg-muted` at half strength under the pointer and whole while it is held.
- The session list is one stop of Tab, which `organisms/session-list/stops.ts` moves with the arrows. The `Tree` of `nsh/base` does not fit it: its rows take no description and no action for screen readers, which hear the row under the arrows as the selected one instead of the open one, and `revealItem` stops short of a row that was never drawn. A button in a row, which shows under the pointer or with the keyboard, is a sibling of the row and not a child.
- A change of the classes of a view starts the wait for its tooltip again, so what changes under the pointer goes on another view.
- A tooltip goes below its trigger. A button at an edge of the window gives `tooltipPlacement` and `tooltipAlign`, because macOS lets the tooltip hang outside.
- The text of the conversation and the composer are at most 560 points wide, and code and tables 680.
- The composer of a conversation stays at the bottom and floats over the transcript, on a surface that `composer/index.tsx` picks for the system (D-0132): Liquid Glass on macOS and iOS, a blur on Windows and Android, and the opaque card on Linux, where NSH draws no blur. The transcript leaves the room of its measured height at the end, and the view that places the composer lets presses and scrolls pass beside it. A surface that content passes behind keeps its texts at 4.5 to 1 over all white and all black. Measure that in the pixels of a picture, because the glass and the blur of macOS have a tint of their own.
- A motion takes its spring from `src/components/motion.ts`, and its time from a constant with a number whose name ends in `SECONDS`, which `verify.ts motion` slows down. NSH moves only the frame of a `sharedElement`: what is in it has its last place from the first frame, and one inside another moves twice as far.
- Every rounded corner is a squircle: `corner-squircle` stands in the same string as `rounded-*`, and the lint rule `require-squircle-corners` fails without it. A circle or a pill is `rounded-full`. The rule does not see a `borderRadius` in `style`, nor the boxes that a component of NSH draws, such as the code of a `TextView`, so give those the class too.
- Where a surface has an even space of up to 24 points around another, its radius is the inner one plus the padding and the border.
- The properties of a component have the type `<Name>Properties` and the parameter `properties`.
- Generic components go in `packages/components/src/components/`. The application's own go in `application/src/components/`, sorted by size as in Atomic Design: `atoms` (the marks of a project and of an agent), `molecules` (a session row, the composer), `organisms` (the session list, the conversation, the command center) and `templates` (the shell). An organism uses molecules and atoms, and a molecule uses atoms. A template is a layout that receives its content, and a page fills a template with real data. `src/application.tsx` is the only page today, and the folder `pages` comes with the second screen.

## Themes

- The look comes from a theme plugin (D-0122). The default one, with Jade Dark and Jade Light, and the contract of a theme are in the Plugins repository. The application takes them as `@jade/plugins`, at the commit that the catalog of the root `package.json` pins.
- `applyTheme` in `application/src/themes/apply.ts` is the only way to change the look. It takes a theme of either kind, dark or light, and returns the tokens that it refused. With any, the look stays.
- A person picks a theme for each kind in the settings, so any color can change while a view shows. Never put a transition on a fill or a text color that stays: it would run behind the rest of the window.
- A view names a color as a token of the contract, such as `bg-card` or `text-tertiary`. The other tokens of NSH, such as `popover`, do not follow a theme, except the two that `nshTheme` in `theme.ts` sets for what `TextView` draws: `destructive` and `syntax-comment`. Code goes on `bg-card`, because the other colors that NSH gives it have too little contrast on `bg-muted`.
- To change a color or add a token, change Plugins first, then the pinned commit here.
- `bun run build` writes `application/theme.json` from the default themes, and Git ignores it. NSH reads it to check classes and to write the types of `token()`.

## Texts

- Every text that a person reads or hears comes from `t` of `nsh/i18n`: labels, placeholders, tooltips, accessibility labels and the title of the window. The files are `locales/<language>.yml`, beside `nsh.json`. The Brazilian texts are in `pt.yml`, without a region, so that NSH gives them to every person whose language is Portuguese. A new text is one line in each file, and a new language is one new file. When a file gets long, split it by area, as in `locales/sidebar.en.yml`: the keys stay the same.
- A key says what the text is for, such as `composer.send`, and never repeats the English. A whole sentence is one key, with `%{name}` for what changes in it.
- Call `t` where the text shows, never into a constant, so that it follows the language. A list keeps the key or the state, and the view calls `t`.
- The components of `@jade/components` receive their texts and know no key.
- What the host or an agent names is data and is not translated: sessions, projects, hosts, profiles, models and efforts.
- Numbers, ages and dates follow the language of the texts beside them, which can differ from `locale()`. The key `language` of each file names it. Write them with the functions of `application/src/sessions/format.ts`, never with `locale()` alone.
- The words of the interface are those of D-0069. The top of `locales/pt.yml` lists their Portuguese: read it before you translate, and add a new term there.
- `application:check` fails on a key that does not exist and on a key that one language lacks.
- A headless test opens the application in `en-US`. A test of another language passes `locale` to `open`, and one on a real window also passes `localeSettings: { languages: [locale] }`, because the window reads the languages of the machine.

## Icons

- `Icon` of `@jade/components` draws a character of `@jade/icons` in the font family `lucide`.
- The application registers the family with `import "@jade/icons/lucide.woff2"` in `application/src/window.tsx`. `src/generated.ts` of `@jade/icons`, with a constant per icon, is generated, and Git ignores it.
- The application imports `@jade/icons` from its `dist/`, so the packages are built before a check: `bun run build`. The first shell of a new worktree builds them.

## jade-client

- The screens are TSX. The one Rust crate is `jade-client`, in `application/ext/jade-client` (D-0111). `nsh.json` lists it, NSH links it into every host that it builds, and TSX imports it as `jade-client`. Load `jade-rust` before writing its Rust.
- `src/connection`, `src/lists` and `src/session` talk to a host, and exist in Host too until Host drops its copy, so a fix goes to both. `src/local_host` finds or starts the host of this computer. `src/interface` is what TSX imports, and the only folder that knows NSH.
- Every engine of the process can reach the Rust modules of the application, the engine of a plugin included. `Host.claim()` gives a `HostConnection` to the first engine that asks, and refuses the others while that one runs (D-0112). Put what TSX may do with a host on `HostConnection`, never on `Host`.
- `onState`, `onProjects` and `onSessions` bring what is there, and then only what changed: a session is about 270 characters and 1.3 µs, and 1,000 of them 0.9 ms. A new list follows them, with a `Share` in `src/interface/share.rs`. The transcripts do not cross yet (T-0126).
- NSH runs an `async` function of a module as a task of the engine, where globals and a Tokio runtime are at hand. A function that is not `async` has neither.
- When no host answers, the application starts the program that `JADE_HOST_PROGRAM` names, with `serve`, detached, so that it outlives the application (D-0086). `devenv.nix` sets it to `target/host/debug/jade` of the checkout, which `devenv tasks run application:host` builds from the revision of Host in `Cargo.toml`. While that is not built, the window says so with that command, and "Try again" finds it afterwards. Set it in `devenv.local.nix` for another program. Nothing is searched.
- A host keeps its socket and its sessions in a state directory, and the application connects to whichever host runs there. The main checkout uses the default one, `~/.local/state/jade`, with the real sessions of the person and the `jade` command. `JADE_STATE_DIRECTORY` names another, and `devenv.nix` sets it in a worktree, so that a worktree has a host and sessions of its own. Its host stays after the window closes: `target/host/debug/jade stop --state-directory "$JADE_STATE_DIRECTORY"` ends it. Whatever is not for the person who runs it, such as a test, sets it to a folder under `/tmp` first.
- `jade-protocol` and `jade-host` come from Host at one revision, in the root `Cargo.toml`. A change of the protocol is a pull request in Host, and then one here that moves both.
