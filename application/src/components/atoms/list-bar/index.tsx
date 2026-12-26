import { nativeComponent } from "nsh";
import { t } from "nsh/i18n";

type ListBarProperties = {
	search: string;
	placeholder: string;
	settingsLabel: string;
};

type ListBarEvents = {
	search: { text: string };
	settings: null;
};

/** The component of `jade-phone`, which gives its page a toolbar and draws nothing itself. */
const NativeListBar = nativeComponent<ListBarProperties, ListBarEvents>("jade.list-bar", {
	props: ["search", "placeholder", "settingsLabel"],
	events: ["search", "settings"],
});

type Properties = {
	search: string;
	onSearch: (text: string) => void;
	onOpenSettings: () => void;
};

/**
 * The bar at the bottom of the list on iOS: the settings, and beside them the search of the system, which goes up with the
 * keyboard. It belongs in the page of the list, at any place, because it takes no room there.
 */
export function ListBar(properties: Properties) {
	return (
		<NativeListBar
			search={properties.search}
			placeholder={t("sessionList.search.placeholder")}
			settingsLabel={t("sessionList.settings")}
			style={{ position: "absolute", width: 0, height: 0 }}
			onSearch={({ text }) => properties.onSearch(text)}
			onSettings={properties.onOpenSettings}
		/>
	);
}
