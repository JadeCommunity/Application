# Feature map

How a person reaches each feature of the application, and what proves that it works. Read the file of the feature before you drive it.

## Before every recipe

- Run the commands from the root of the worktree, after Launch in [SKILL.md](../SKILL.md), which sets `PATH` and `evidence`.
- Do not copy them one by one: `verify.ts recipes` runs those of a feature, of a behavior or of a change ([SKILL.md](../SKILL.md)). It runs a recipe with `--everywhere` in English and light alone, unless the change needs more.
- Each command opens an application of its own at 1200 by 780 points, with the first session open, which has a request over its composer, and the sidebar at 300 points. Nothing carries over to the next.
- The sessions are those of `application/src/sessions/fixtures.ts`. Their titles are data, so they are the same in every language.

## Features

- [Sidebar](sidebar.md): hide and show, resize from the edge, less motion.
- [Back and forward](history.md): the two arrows at the top left, their keys, and what counts as a step.
- [View panel](view-panel.md): the views beside a session, their tabs, and the room for both sides.
- [Changes](changes.md): what a session changed on the disk, in the panel, in the list and in its header.
- [Sessions](sessions.md): the groups, opening and settling one, the keyboard and the search.
- [Command center](command-center.md): Command+K, the search over sessions and commands, and the keys of the commands.
- [Menu of the application](menu.md): the menus at the top of the screen of a Mac, and what they dim.
- [Conversation](conversation.md): the messages, what the agent does on the way, and why it stopped.
- [Composer](composer.md): writing and sending a message, stopping a turn, and the project, the model and the mode of a session.
- [Queue](queue.md): the messages that wait for the turn to end, over the composer.
- [Requests](requests.md): what the agent asks over the composer, and the answers.
- [Settings](settings.md): the language, the start at login, the appearance, the themes, and what is kept.
- [Host](host.md): the sessions of a real host, and what the person is told while it is away or does not start.
- [Closed window and notifications](notifications.md): what goes on with the window closed, and what the person is told.
- [Links](links.md): what a `jade://` link opens, the text that it brings and the messages.
- [Fields and focus](fields.md): hover, focus, a press anywhere in a field and the ring of the keyboard.
- [Window](window.md): its buttons, tooltips, languages, appearances, size and place.

## Reporting

- Name the behavior by its identifier, such as `sidebar-reset`, with the way it ran and its evidence.
- A feature with several entry points is proved when each one was driven. Say which were not.

## Adding a feature

Add it in the pull request that builds it:

1. Write `<feature>.md` with a title, one paragraph on what the person gets, a line `Code:` with the folders that draw it, and four sections: `Sub-features`, `How to get to it (user POV)`, `Driving it with verify.ts` and `Gotchas`. A new behavior of a feature that is here goes into its file.
2. Give each behavior an identifier. List every way a person has to reach it, keys and links included.
3. Give each recipe an `expect` on what the person would notice, and run it in the real window. Give its evidence a folder that no other recipe has. `verify.ts recipes` finds a recipe that is one call of `drive` or `motion` below an item of the list.
4. When a view moves without anyone touching it, give it a `testID` and add its selector to `ALWAYS_MOVING` in `scripts/harness.ts`.
5. Add the file to the list above.
