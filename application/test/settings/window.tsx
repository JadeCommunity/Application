// oxlint-disable-next-line import/no-unassigned-import -- The entry of the application mounts its window when it loads.
import "../../src/samples";

import type { InstalledTheme } from "../../src/themes/installed";

import { puzzleIcon } from "@jade/icons";
import { colorScheme, host, Storage } from "nsh";
import { t } from "nsh/i18n";

import { SettingValue } from "../../src/components/atoms/setting-value";
import { settingsPageRegistry } from "../../src/settings/pages";
import { themeRegistry } from "../../src/themes/installed";

// The window mounted right before this, so this is what its first frame has. The test reads it from the storage.
void Storage.setItem("firstFrame", JSON.stringify([colorScheme(), t("sidebar.hide")]));

// The test registers what comes from plugins, in the place of a host.
host.on<InstalledTheme>("theme", (theme) => {
	host.on("remove", themeRegistry.register(theme));
});

host.on("page", () => {
	const remove = settingsPageRegistry.register({
		identifier: "weather",
		icon: puzzleIcon,
		title: () => "Weather",
		sections: [
			{
				title: () => "Forecast",
				settings: ["Place", "Days"].map((title) => ({
					title: () => title,
					description: () => "What the forecast is for.",
					control: () => <SettingValue text="Any" />,
				})),
			},
		],
	});

	host.on("remove", remove);
});
