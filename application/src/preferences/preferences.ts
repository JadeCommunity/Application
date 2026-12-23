import type { ThemeKind } from "../themes/theme";
import type { LocaleTag } from "nsh/i18n";

/** Which appearance the window shows. `system` follows the one of the system (D-0108). */
export type AppearanceMode = "system" | ThemeKind;

/** What a person chose about how the application looks and speaks on this device (D-0036). */
export type Preferences = {
	readonly mode: AppearanceMode;

	/**
	 * The identifier of the theme of each kind, where the person chose one. It stays when the theme is gone, so that the
	 * choice comes back with its plugin.
	 */
	readonly themes: Readonly<Partial<Record<ThemeKind, string>>>;

	/** A language of `locales/`, or the one of the system. */
	readonly language: "system" | LocaleTag;
};

export const appearanceModes: readonly AppearanceMode[] = ["system", "light", "dark"];

/** The preferences that `saved` holds. What is missing or cannot be used takes its default. */
export function readPreferences(saved: string | null, languages: readonly string[]): Preferences {
	const values = parse(saved);

	return {
		mode: appearanceModes.find((mode) => mode === values.mode) ?? "system",
		themes: { dark: values.themes?.dark, light: values.themes?.light },
		// A choice of a region, such as pt-BR, keeps its language when the texts are for every region.
		language: languages.find((language) => `${values.language}-`.startsWith(`${language}-`)) ?? "system",
	};
}

/** The saved values as they are. They come from a file, so any of them can be missing or something else. */
function parse(saved: string | null): Partial<Preferences> {
	try {
		return (JSON.parse(saved ?? "{}") ?? {}) as Partial<Preferences>;
	} catch {
		return {};
	}
}
