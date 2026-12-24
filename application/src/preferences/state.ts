import type { SystemAppearanceReader } from "../themes/system-appearance";
import type { Preferences } from "./preferences";
import type { Accessor } from "nsh";

import { computed, effect, signal, Storage } from "nsh";
import { availableLocales, setLocale } from "nsh/i18n";

import { showAppearance } from "../themes/appearance";
import { applyTheme } from "../themes/apply";
import { findTheme } from "../themes/installed";
import { readPreferences } from "./preferences";

export type PreferencesState = {
	preferences: Accessor<Preferences>;

	/** Changes some of them at once, and keeps them for the next start. */
	change: (changes: Partial<Preferences>) => void;
};

/**
 * Reads the preferences of a profile and gives the application their look and their language, now and after each change.
 *
 * Await it before the window mounts, so that the first frame is already right. This is the only place that knows where
 * the preferences are kept: the storage of NSH, until jade-client brings the preferences file (D-0046). `readSystem` asks
 * the system for its appearance, and a test leaves it out because it has a system of its own.
 */
export async function openPreferences(
	profile: string,
	readSystem: SystemAppearanceReader = async () => undefined,
): Promise<PreferencesState> {
	const key = `preferences/${profile}`;
	const preferences = signal(readPreferences(await Storage.getItem(key), availableLocales()));

	showAppearance(
		computed(() => preferences().mode),
		readSystem,
	);

	// Each follows its own part, so that another choice, such as the model used last, applies neither again.
	const language = computed(() => preferences().language);
	const themes = computed(() => preferences().themes);

	effect(() => {
		const chosen = language();

		setLocale(chosen === "system" ? null : chosen);
	});

	// The default themes are applied too: application/theme.json can be older than them until the next build.
	effect(() => {
		const { dark, light } = themes();

		applyTheme(findTheme("dark", dark).theme);
		applyTheme(findTheme("light", light).theme);
	});

	return {
		preferences,
		change: (changes) => {
			preferences.update((current) => ({ ...current, ...changes }));

			// The choice still holds until the application closes, so a failure is not worth a message to the person.
			Storage.setItem(key, JSON.stringify(preferences())).catch((error: Error) => {
				console.error("The preferences were not saved:", error);
			});
		},
	};
}
