import { effect, keymap } from "nsh";

/** How much of what shows a page key moves over. The rest stays in sight, so that the person finds the line again. */
export const PAGE = 0.9;

type PageKeysOptions = {
	/** Whether a dialog is over the window, which then takes the keys. */
	covered: () => boolean;

	/** Moves one page down, or up with `-1`. */
	turnPage: (direction: 1 | -1) => void;
};

/** Gives Page Up and Page Down to a screen wherever the focus is, because Tab does not stop at what it scrolls. */
export function bindPageKeys(options: PageKeysOptions) {
	effect(() => {
		if (!options.covered())
			keymap.bind(
				{ pagedown: () => options.turnPage(1), pageup: () => options.turnPage(-1) },
				{ when: "always", repeat: true },
			);
	});
}
