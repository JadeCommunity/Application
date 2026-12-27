import type { NotifiedEvent } from "../notifications/events";
import type { UsedModel } from "../sessions/starting";
import type { ThemeKind } from "../themes/theme";
import type { LocaleTag } from "nsh/i18n";

/** Which appearance the window shows. `system` follows the one of the system (D-0108). */
export type AppearanceMode = "system" | ThemeKind;

/** What the person wants to be told while they are elsewhere, and whether with a sound (D-0051). */
export type NotificationPreferences = Readonly<Record<NotifiedEvent | "sound", boolean>>;

/** What a person chose about the application on this device (D-0036). */
export type Preferences = {
	readonly mode: AppearanceMode;

	/**
	 * The identifier of the theme of each kind, where the person chose one. It stays when the theme is gone, so that the
	 * choice comes back with its plugin.
	 */
	readonly themes: Readonly<Partial<Record<ThemeKind, string>>>;

	/** A language of `locales/`, or the one of the system. */
	readonly language: "system" | LocaleTag;

	readonly notifications: NotificationPreferences;

	/** The agent and the model that a session used last, with its effort, where the next new one starts (D-0101). */
	readonly lastModel?: UsedModel;

	/** The effort that each model had last, by its agent and its value. */
	readonly modelEfforts?: Readonly<Record<string, string>>;

	/** The models with a star, by their agent and their value. One that no agent offers any more stays here, unseen. */
	readonly favoriteModels?: readonly string[];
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

		// Everything is on until the person turns it off.
		notifications: {
			permission: values.notifications?.permission !== false,
			question: values.notifications?.question !== false,
			finished: values.notifications?.finished !== false,
			failed: values.notifications?.failed !== false,
			sound: values.notifications?.sound !== false,
		},

		// It is only compared with what the agents offer, so one that cannot be used matches none of them.
		lastModel: values.lastModel ?? undefined,
		modelEfforts: values.modelEfforts ?? undefined,
		favoriteModels: Array.isArray(values.favoriteModels) ? values.favoriteModels : undefined,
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
