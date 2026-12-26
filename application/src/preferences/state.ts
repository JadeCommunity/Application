import type { SystemAppearanceReader } from "../themes/system-appearance";
import type { Preferences } from "./preferences";
import type { Accessor } from "nsh";

import { signal, Storage, untracked } from "nsh";
import { availableLocales, setLocale } from "nsh/i18n";

import { createAppearance } from "../themes/appearance";
import { applyTheme } from "../themes/apply";
import { findTheme, themeRegistry } from "../themes/installed";
import { readPreferences } from "./preferences";

/** Where the storage has them. The choices of a person are there already, so it stays as it is. */
const KEY = "preferences/Default";

export type PreferencesState = {
	preferences: Accessor<Preferences>;

	/** Changes some of them at once, and keeps them for the next start. */
	change: (changes: Partial<Preferences>) => void;
};

/**
 * Reads the preferences and gives the application their look and their language, now and after each change.
 *
 * Await it before the window mounts, so that the first frame is already right. This is the only place that knows where
 * the preferences are kept: the storage of NSH, until jade-client brings the preferences file (D-0046). `readSystem` asks
 * the system for its appearance, and a test leaves it out because it has a system of its own.
 */
export async function openPreferences(
	readSystem: SystemAppearanceReader = async () => undefined,
): Promise<PreferencesState> {
	const preferences = signal(readPreferences(await Storage.getItem(KEY), availableLocales()));

	const showMode = createAppearance(readSystem);

	const showThemes = ({ dark, light }: Preferences["themes"]) => {
		applyTheme(findTheme("dark", dark).theme);
		applyTheme(findTheme("light", light).theme);
	};

	/** Gives the application what is new, so that another choice, such as the model used last, applies nothing again. */
	const apply = (next: Preferences, last?: Preferences) => {
		if (next.mode !== last?.mode) showMode(next.mode);

		if (next.language !== last?.language) setLocale(next.language === "system" ? null : next.language);

		// The default themes are applied too: application/theme.json can be older than them until the next build.
		if (next.themes !== last?.themes) showThemes(next.themes);
	};

	apply(untracked(preferences));

	// A theme can come and go with its plugin.
	themeRegistry.onChange(() => showThemes(untracked(preferences).themes));

	return {
		preferences,
		change: (changes) => {
			const last = untracked(preferences);

			preferences.set({ ...last, ...changes });
			apply(untracked(preferences), last);

			// The choice still holds until the application closes, so a failure is not worth a message to the person.
			Storage.setItem(KEY, JSON.stringify(untracked(preferences))).catch((error: Error) => {
				console.error("The preferences were not saved:", error);
			});
		},
	};
}
