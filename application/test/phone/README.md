# Jade on a real iPhone (T-0105, first part)

Jade with sample data on the iPhone 15 Pro of the owner, without a host. This folder is a trial and stays in its branch.

## What is ready

Read on 2026-12-26 without touching the phone:

- The iPhone (iOS 27.2.1) is paired with this Mac over the network, and its developer mode is on.
- The certificate "Apple Development" in the keychain signs without a question. The profile "iOS Team Provisioning Profile: \*" names this iPhone. Both end on 2027-02-11.
- `target/ios/trial/Jade Trial.ipa` is built and signed, 17 MB. The application that measures is built too.

## What you do, once

The commands run in the root of this worktree, `Worktrees/Application/T-0105-real-iphone`. An agent can run all of them once the phone is unlocked and you said so.

1. Put the iPhone beside the Mac, in the same Wi-Fi. A cable is not needed. With one, everything is faster, and the phone may ask "Trust This Computer?": Trust, and your code.
2. On the iPhone, set Settings, Display & Brightness, Auto-Lock to 5 minutes, and unlock it.
3. `application/test/phone/phone.sh check` prints the model, and `passcodeRequired: false` once it is unlocked.
4. `application/test/phone/phone.sh install`: "Jade Trial" appears with an empty icon and opens at the list. If iOS says "Untrusted Developer", go to Settings, General, VPN & Device Management, your name, Trust, and run the command again.
5. Use it as you like for some minutes. The list below says what I cannot see from here.
6. `application/test/phone/phone.sh measure`. The same run took two and a half minutes in the simulator. A second application appears. iOS asks whether it may find devices on your local network: Allow. Then do not touch the phone until the table appears. It scrolls and writes by itself, and the screen is filmed.
7. `application/test/phone/phone.sh remove` takes "Jade Trial" away. The second application goes as any other does: hold its icon, Remove App.

Nothing here reaches a host or a session of yours. The samples start again each time.

## What only your hand and eye tell

| Do this                                                                                            | Look for                                                                    |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Open "A transcript of 300 entries" and throw it up and down                                        | Whether it is as smooth as Messages, and whether parts come in late         |
| Open "An agent that never stops", scroll up while it writes, and go back to the end with the arrow | Whether the text stays where you read                                       |
| Write two sentences there, with the keyboard of the phone                                          | Whether a letter comes late, and whether the field moves with the keyboard  |
| With the keyboard open, drag the text down slowly, stop halfway, and let go                        | Whether the composer stays on the keyboard, as in Messages                  |
| Search in the bar under the list, open a result, and go back                                       | Whether the bar is where Mail has it, and whether the search is still there |
| The two buttons at the top of a conversation                                                       | Whether you know what each one is without a word beside it                  |
| Swipe back slowly from the left edge, and let go halfway                                           | Whether the list comes with the finger and goes back                        |
| "Draw the shell on NSH": answer the permission and the four questions, one with the keyboard open  | Whether you would approve a command like this on a phone                    |
| Lock the phone for a minute in "An agent that never stops", and take a call or play one            | Whether it goes on where it was                                             |
| Hold the phone after ten minutes of "An agent that never stops"                                    | Whether it gets warm                                                        |
| Settings, Accessibility, VoiceOver, for one minute in the list and one in a conversation           | Whether it reads one column alone                                           |
| Settings, Display & Brightness, Text Size, two steps up                                            | The rows of the list, whose height is fixed                                 |

## Films and numbers

`phone.sh film 60 by-hand` films the screen for 60 seconds into `/tmp/jade-evidence/T-0105/phone`. `phone.sh trace "Animation Hitches" 30` counts the frames that came late while you scroll, and `phone.sh trace "Power Profiler" 120` reads the power, without a cable.

`measure.test.tsx` runs in the simulator too: `application/test/phone/nsh-ios.sh test application/test/phone/measure.test.tsx --target ios --headless --release --fps -v > log`, and then `read-measures.py log`.

## What is here

- `trial.tsx`: the entry with the samples.
- `measure.test.tsx` and `read-measures.py`: what a person does, step by step, and what each part cost.
- `tools.nix` and `nsh-ios.sh`: the Rust and the NSH that build for iOS, which the shell of the repository does not have.
- `examples/`: the faults of NSH, one small file each. They are not reported.
