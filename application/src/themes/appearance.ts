import type { AppearanceMode } from "../preferences/preferences";
import type { SystemAppearanceReader } from "./system-appearance";

import { colorScheme, effect, setColorScheme, untracked } from "nsh";

/** How long NSH may take to hear from the system which appearance shows. It took about 250 on macOS 27. */
const REPORT_MILLISECONDS = 1000;

/**
 * Gives the function that shows the application in the appearance of a mode, at once. It is called at the start and with
 * each choice of the person, and not from an effect, because the appearance is a signal of NSH.
 *
 * While the application shows an appearance of its own, NSH takes that one for the system's. Going back to the system it
 * would show the wrong one until the system reports, so the one that `readSystem` finds shows first, and NSH follows the
 * system again once it knows better. Without an answer, the last one that NSH told stands in for it.
 */
export function createAppearance(readSystem: SystemAppearanceReader): (mode: AppearanceMode) => void {
	let lastSystem = untracked(colorScheme);
	let followsSystem = false;
	let isStart = true;
	let endLast = () => {};

	effect(() => {
		const shown = colorScheme();

		if (followsSystem) lastSystem = shown;
	});

	const show = (next: AppearanceMode) => {
		followsSystem = next === "system";
		setColorScheme(next);
	};

	return (mode) => {
		endLast();

		if (mode !== "system" || isStart) {
			isStart = false;
			show(mode);

			return;
		}

		let report: ReturnType<typeof setTimeout> | undefined;
		let isOver = false;

		endLast = () => {
			isOver = true;
			clearTimeout(report);
		};

		void readSystem().then((answer) => {
			if (isOver) return;

			const system = answer ?? lastSystem;

			if (answer === undefined && system === untracked(colorScheme)) {
				show("system");

				return;
			}

			show(system);
			report = setTimeout(() => show("system"), REPORT_MILLISECONDS);
		});
	};
}
