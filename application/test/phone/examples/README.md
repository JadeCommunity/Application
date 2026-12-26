# Faults of NSH 0.11.0 on iOS

Seen in the simulator of iOS 27.1 (iPhone Duo) on 2026-12-26. Nobody reported them yet. Run them from this folder:

```
../../../../.devenv/ios-1/bin/nsh test examples.test.tsx --target ios --headless
```

| File                        | What happens                                                                                                                            | What should                                            |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `popover-in-header.tsx`     | A popover whose button is in `headerRight` opens at the top left of the screen. NSH says that the button is at 0, 0                     | It opens under the button, as the one of the page does |
| `zoom-in-split.tsx`         | With `uiScale: 1.2`, a page in a `SplitView` is higher than the screen, and its lower sixth is out of sight                             | It fits, as in a `NavStack` alone                      |
| `zoom-in-split.tsx`         | A strip of 14 points over the header keeps the color of the system, whatever `headerClass` says                                         | The color of the header goes up to the edge            |
| `type-in-split.tsx`         | `app.type` in a test fails with "is covered: a press there reaches `view:7`". A press and the keyboard of a person work                 | It writes                                              |
| `keyboard-under-finger.tsx` | A finger takes the keyboard down, and the field stays in the air until the finger lets go. The height of the keyboard changes only then | The field stays on the keyboard, as in Messages        |
| none                        | `HeaderItem` takes the name of a symbol and no SVG, though the `TabBar` of NSH draws one                                                | An icon of the application, in the color of the bar    |
| none                        | Without a simulator, `nsh test` draws the two columns of a `SplitView` over each other for `platform: "ios"`                            | One column, as for Android                             |
