import type { Side } from "./side";

import { foldHorizontalIcon, unfoldHorizontalIcon } from "@jade/icons";
import { announce, cleanup, effect, platform } from "nsh";
import { t } from "nsh/i18n";

import { commandRegistry } from "../../../commands/registry";
import { formatCount } from "../../../sessions/format";

/** How much a command changes the width of a side, in points. */
const STEP = 20;

/** A held key changes the width again before this passes, and screen readers hear only the last one. */
const REST_MILLISECONDS = 150;

// The arrow says where the edge goes, with the keys that resize a pane of iTerm2. The panel adds Shift and not Option,
// because VoiceOver takes what has Control and Option. Elsewhere the keys belong to the desktop, and Tab reaches the edge.
const KEYS = { left: "ctrl+cmd", right: "ctrl+shift+cmd" };

/** Registers the commands that change the width of a side by keyboard, for as long as it is open (D-0130). */
export function registerWidthCommands(side: Side) {
	let resting: ReturnType<typeof setTimeout> | undefined;

	const change = (by: number) => {
		const width = side.changeWidth(by);

		clearTimeout(resting);
		resting = setTimeout(() => announce(t(`${side.name}.width`, { width: formatCount(width) })), REST_MILLISECONDS);
	};

	const shortcut = (arrow: "left" | "right") => (platform.os === "macos" ? `${KEYS[side.edge]}+${arrow}` : undefined);

	const outwards = side.edge === "left" ? "right" : "left";

	cleanup(() => clearTimeout(resting));

	effect(() => {
		if (!side.open()) return;

		for (const { name, icon, keys, by } of [
			{ name: "widen", icon: unfoldHorizontalIcon, keys: shortcut(outwards), by: STEP },
			{ name: "narrow", icon: foldHorizontalIcon, keys: shortcut(side.edge), by: -STEP },
		] as const)
			cleanup(
				commandRegistry.register({
					identifier: `${side.name}.${name}`,
					icon,
					label: () => t(`${side.name}.${name}`),
					words: () => t(`${side.name}.widthWords`),
					shortcut: keys,
					// No field of macOS uses these arrows, and NSH keeps every arrow for the field without this.
					binding: { when: "always", repeat: true },
					run: () => change(by),
				}),
			);
	});
}
