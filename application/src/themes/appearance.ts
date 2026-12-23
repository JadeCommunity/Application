import type { AppearanceMode } from "../preferences/preferences";
import type { Accessor } from "nsh";

import { cleanup, colorScheme, effect, setColorScheme, untracked } from "nsh";

/** How long NSH may take to hear from the system which appearance shows. It took about 250 on macOS 27. */
const REPORT_MILLISECONDS = 1000;

/**
 * Shows the application in the appearance of `mode`, at once.
 *
 * While the application shows an appearance of its own, NSH takes that one for the system's. Going back to the system it
 * would show the wrong one until the system reports, so the last appearance that the system had shows first, and NSH
 * follows the system again once it knows better. A system that changed meanwhile is right after that.
 */
export function showAppearance(mode: Accessor<AppearanceMode>) {
	let system = untracked(colorScheme);
	let followsSystem = false;

	effect(() => {
		const shown = colorScheme();

		if (followsSystem) system = shown;
	});

	const show = (next: AppearanceMode) => {
		followsSystem = next === "system";
		setColorScheme(next);
	};

	effect(() => {
		const next = mode();

		if (next !== "system" || system === untracked(colorScheme)) {
			show(next);

			return;
		}

		show(system);

		const report = setTimeout(() => show("system"), REPORT_MILLISECONDS);
		cleanup(() => clearTimeout(report));
	});
}
