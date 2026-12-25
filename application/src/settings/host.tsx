import type { SettingsPage } from "./pages";
import type { Setting as HostSetting, RequestOutcome, SettingValue } from "jade-client";
import type { Accessor } from "nsh";

import { laptopIcon } from "@jade/icons";
import { t } from "nsh/i18n";

import { PluginSetting } from "../components/molecules/plugin-setting";
import { createDraftMemory } from "../plugins/draft-memory";

/** How many started sessions work together on a host that nobody changed. */
export const DEFAULT_LIMIT = 8;

const LIMIT_KEY = "startedSessions";

type HostPageOptions = {
	/** The name of the host, which is the title of its page. */
	name: Accessor<string>;

	/** How many started sessions work together. */
	limit: Accessor<number>;

	/** Changes that, or takes the change back without a number. */
	onLimit: (limit?: number) => void;
};

/** The page of a host, with what holds for every session on it. */
export function hostPage({ name, limit, onLimit }: HostPageOptions): SettingsPage {
	const drafts = createDraftMemory();

	const setting = (): HostSetting => ({
		key: LIMIT_KEY,
		title: t("family.settings.limit"),
		description: t("family.settings.limitDescription"),
		source: limit() === DEFAULT_LIMIT ? "default" : "profile",
		control: { type: "integer", value: limit(), default: DEFAULT_LIMIT, minimum: 1, maximum: 32 },
	});

	const change = (value?: SettingValue): Promise<RequestOutcome> => {
		onLimit(value?.type === "integer" ? value.value : undefined);

		return Promise.resolve({ kind: "done" });
	};

	return {
		identifier: "host",
		icon: laptopIcon,
		title: name,
		words: () => t("family.settings.words"),
		sections: [
			{
				title: () => t("family.settings.section"),
				settings: [
					{
						key: LIMIT_KEY,
						title: () => t("family.settings.limit"),
						description: () => t("family.settings.limitDescription"),
						control: (properties) => (
							<PluginSetting
								label={properties.label}
								describedBy={properties.describedBy}
								setting={setting()}
								takeDraft={(saved) => drafts.take("host", LIMIT_KEY, saved)}
								onProblem={properties.onProblem}
								onChange={change}
							/>
						),
					},
				],
			},
		],
	};
}
