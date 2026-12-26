# Application

The Jade application for macOS, iOS and Android. `AGENTS.md` says how to work on it.

## Two copies of Jade

A Mac can have both open at the same time, and neither knows of the other.

|                 | Jade                                                       | Jade Development                                                           |
| --------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------- |
| For             | Work                                                       | Trying a change of Jade                                                    |
| Starts with     | `~/Applications/Jade.app`                                  | `nsh run --target macos` in a checkout                                     |
| Host            | The one inside the application                             | `target/host/debug/jade`, which `devenv tasks run application:host` builds |
| State directory | `~/.local/state/jade`                                      | `~/.local/state/jade-development`, and a temporary one in a worktree       |
| Preferences     | `~/Library/Application Support/community.jade.application` | `~/Library/Application Support/community.jade.application.development`     |
| `jade://` links | Opens them                                                 | Does not get them from the system                                          |

The top of the sidebar tells them apart: the copy in development says Development there, and Jade says nothing. The Dock and the menu bar have the name of each.

## Install and update Jade

In the main checkout of this repository, after `git pull`:

```sh
devenv tasks run application:install
```

It builds the commit that is checked out, which has to be on `main`, and puts it in `~/Applications/Jade.app`. Changes that are not committed stay out of it. The first build takes about ten minutes, one after a change of the Rust about four, and any other a few seconds. There is a whole application in the folder at every moment.

An update never stops work. The command says what is left to do:

- When Jade is open, it stays as it was until you quit it and open it again. Closing the window does not quit it, because Jade goes on in the menu bar: choose "Quit Jade" in its menu there, or press Command+Q. The agents go on meanwhile.
- The host restarts at once when no session works or waits for you. When one does, the host goes on in the old version, and the command says why. Run it again once the sessions are done, and it restarts the host without building anything.

Until then the new application can meet the old host. That works while both speak the same version of the protocol. When they do not, the window says so, and what to do.

"About Jade" in the menu shows the commit after the version, as in `0.1.0+0ca2ba9`. The whole commit is in `Info.plist`:

```sh
plutil -extract JadeCommit raw ~/Applications/Jade.app/Contents/Info.plist
```

To stop the host of Jade:

```sh
~/Applications/Jade.app/Contents/Helpers/jade stop --state-directory ~/.local/state/jade
```

`jade stop` and `jade restart` refuse while a session works or waits for you, and `--force` ends that work. Without `--state-directory` they take the directory in `JADE_STATE_DIRECTORY`, which the shell of a checkout sets to that of the copy in development, and then `~/.local/state/jade`. They name the directory before they end a host.

A host that you stop stays away until Jade opens again or you start one with `jade serve` or `jade restart`. One that crashes comes back by itself while Jade is open.

## Access to folders

macOS asks before a program reads the Desktop, Documents, Downloads or another disk. The agents run under the host, so the question has the name of what started the host: Jade when its window did, and the terminal when `application:install` restarted it. A project outside of those folders, as in `~/Developer`, never asks.

## A signature that stays

macOS keeps an answer, such as that for a folder or for the notifications, for an application with the same signature. Without a certificate every install has another one, so macOS can ask again after an update, and the switch of Jade in System Settings can show as on while it only counts for the build before.

A certificate of this Mac keeps the signature the same. It costs nothing and needs no developer account. Make it once, in the main checkout:

```sh
devenv tasks run application:signing-identity
```

It puts the certificate "Jade Local Code Signing" with its key in your login keychain, for 20 years. No password is asked for. When the certificate is there already, nothing changes. From then on `application:install` signs Jade with it, and the first install does that also when Jade is at the newest commit. Quit Jade and open it again after that one. macOS can then ask once more for what you had allowed. When the notifications stop, the page Notifications of the settings says so and opens the place to allow them.

The key cannot be exported from the keychain, and `codesign` uses it without a question. So any program that you run can sign another application as Jade, which would get what you allowed to Jade. The certificate is not trusted, here or on another Mac, and macOS opens Jade because it was built on this one.

To look at the signature, with the same line after every install:

```sh
codesign -d -r- ~/Applications/Jade.app
```

To remove the certificate and its key:

```sh
security delete-identity -c "Jade Local Code Signing" ~/Library/Keychains/login.keychain-db
```

Jade goes on as it is. The next build is signed without a certificate, and macOS asks again. A new certificate counts as another one, so that asks again too.

## Try a build before it is on main

`--input trial=<folder>` installs a third application, Jade Trial, in that folder, from any commit. It has its own identifier and preferences, claims no links, and keeps its state directory in the folder. The path of the folder has to be short, because that of a socket has at most 104 bytes. In a folder under `/tmp`, macOS shows no notifications of the application.

```sh
devenv tasks run application:install --input trial=/tmp/jade-trial
open "/tmp/jade-trial/Jade Trial.app"
```

To remove it, turn "Open in the menu bar at login" off in its settings, quit it, stop its host and delete the folder:

```sh
"/tmp/jade-trial/Jade Trial.app/Contents/Helpers/jade" stop --state-directory /tmp/jade-trial/state
rm -r /tmp/jade-trial ~/Library/Application\ Support/community.jade.application.trial
```
