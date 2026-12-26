# Links to Jade

A `jade://` link opens a place of the application from a page, a message or another program. Anyone can write one, so a link only changes what the window shows, and the person does the rest (D-0129). macOS gives the links to the installed Jade alone, because only a package claims a scheme (D-0146). A test opens one in the copy in development with `openWithUrl`.

| Link                                              | What it opens                                                                            |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `jade://session/<identifier>`                     | A session                                                                                |
| `jade://new-session?project=<name>&prompt=<text>` | A new session in a project, with a prompt that waits for the person to send it           |
| `jade://settings/<page>`                          | A page of the settings: `general`, `appearance` or `plugins`. `language` opens `general` |
| `jade://install-plugin…`                          | Nothing yet. A message says that this version cannot do it                               |
| `jade://pair…`                                    | Nothing yet. A message says that this version cannot do it                               |
| `jade://plugin/…`                                 | Nothing yet. A message says that this version cannot do it                               |

A link has to fit its form exactly. Jade refuses one with an unknown name, a parameter that is not in the form, a parameter that is missing or repeated, one more part of a path, a port or a fragment, and says so in a message. The scheme and the name of the route may be in capitals.

## A session

```
jade://session/0193e4a1-7c2b-7f00-9a51-3c1d2e4f5a6b
```

- `<identifier>` is Jade's identifier of the session, made of letters, digits, `-` and `_`. Jade opens only a session that it lists.

What the person was writing stays in its own session.

## A new session

```
jade://new-session?project=Host&prompt=Read%20the%20runner.%0A%0AThen%20say%20what%20is%20missing.
```

- `project` is the name of a project that Jade lists. It is never a path. A link cannot start a session without a project.
- `prompt` is the text, of up to 4,000 characters. A line break is `%0A`.

Both are needed. Encode them as a form does, with `URLSearchParams` or `encodeURIComponent`: a `+` that is not encoded is a space.

Jade refuses a prompt that the person could not read whole: one with control characters, with characters that are not drawn or that change the order of the text, or with more than 40 blanks in a row. Emoji and scripts that need a joiner work.

A link cannot pick the agent, the model or the host, and it cannot send the prompt. The text gets a draft of its own in the list of sessions, and never replaces another one (D-0154). The same link opens the draft that it has, unless the person changed that. Jade asks before the person discards a text of a link that they changed.

## Links in an answer

`web.ts` opens the links that an agent writes in an answer. It opens `http:` and `https:` in the browser and nothing else, so an answer cannot open a file, another program or a `jade://` link.

## Adding a route

`route.ts` reads a link into a `Route` or a reason to refuse it, and knows no view and no state. `state.ts` is the one place that acts on a route. `system.ts` takes the links from the system. A new route is a form in `route.ts`, its case in `state.ts`, its row above and its tests in `application/test/links/`. No message repeats a text of the link.
