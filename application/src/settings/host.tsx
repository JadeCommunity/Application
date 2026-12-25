import type { SessionSource } from "../sessions/source";
import type { SettingsPage } from "./pages";
import type { Setting as HostSetting } from "jade-client";
import type { Accessor } from "nsh";

import { laptopIcon } from "@jade/icons";
import { computed } from "nsh";
import { t } from "nsh/i18n";

import { HOST_SETTINGS } from "../plugins/source";
import { hostSetting } from "./plugins";

/** The settings with texts in every language. Any other has those that the host gives it, in English. */
const KNOWN_SETTINGS = {
	"sessions.started_at_once": "startedAtOnce",
	"sessions.wakes_in_a_row": "wakesInARow",
} as const;

const isKnown = (key: string): key is keyof typeof KNOWN_SETTINGS => key in KNOWN_SETTINGS;

function textsOf({ key, title, description = "" }: HostSetting) {
	if (!isKnown(key)) return { title: () => title, description: () => description, place: key };

	const name = KNOWN_SETTINGS[key];

	return {
		title: () => t(`settings.host.${name}.label`),
		description: () => t(`settings.host.${name}.description`),
		place: key,
	};
}

/** The page of the host, with what holds for every session on it. A host that is older than its settings has none. */
export function hostPages({ plugins }: Pick<SessionSource, "plugins">): Accessor<SettingsPage[]> {
	return computed(() => {
		const { settings = [] } = plugins.host() ?? {};

		if (settings.length === 0) return [];

		return [
			{
				identifier: "host",
				icon: laptopIcon,
				title: () => t("settings.host.title"),
				words: () => t("settings.host.words"),
				sections: [
					{
						title: () => t("settings.host.started"),
						settings: settings.map((setting) =>
							hostSetting(HOST_SETTINGS, setting, plugins, plugins.host, textsOf(setting)),
						),
					},
				],
			},
		];
	});
}
