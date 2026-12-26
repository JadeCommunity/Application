import type { Accessor } from "nsh";

import { computed, keyboardFrame, platform, safeAreaInsets } from "nsh";

/** The space under a composer, and between it and the keyboard, in points. */
const SPACE = 8;

/** How much nearer to the lower edge than its inset a phone has a composer, as the system has its toolbars, in points. */
const OVER_EDGE = 6;

/** The place of a composer at the bottom of its page. */
export type ComposerPlace = {
	/** The space under it at rest, in points. */
	under: Accessor<number>;

	/** What of that space the keyboard takes before it pushes the composer up. */
	spare: Accessor<number>;

	/** How far the keyboard pushes it up, once that is there. */
	covered: Accessor<number>;
};

export function createComposerPlace(): ComposerPlace {
	const insets = safeAreaInsets();
	const under = () => (platform.desktop ? SPACE : Math.max(SPACE, insets().bottom - OVER_EDGE));
	const spare = () => under() - SPACE;

	return { under, spare, covered: computed(() => Math.max(0, keyboardFrame().height - spare())) };
}
