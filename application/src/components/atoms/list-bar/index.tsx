import { nativeComponent, platform } from "nsh";
import { t } from "nsh/i18n";

type ListBarProperties = {
	search: string;
	placeholder: string;
	settingsLabel?: string;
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
	placeholder: string;
	onSearch: (text: string) => void;

	/** Opens the settings, which then have a button beside the search. */
	onOpenSettings?: () => void;
};

/**
 * The bar at the bottom of a list on iOS: the search of the system, which goes up with the keyboard, and in the list of the
 * sessions the settings beside it. It belongs in the page of the list, at any place, because it takes no room there.
 */
export function ListBar(properties: Properties) {
	return (
		<If when={platform.os === "ios"}>
			<NativeListBar
				search={properties.search}
				placeholder={properties.placeholder}
				settingsLabel={properties.onOpenSettings && t("sessionList.settings")}
				style={{ position: "absolute", width: 0, height: 0 }}
				onSearch={({ text }) => properties.onSearch(text)}
				onSettings={() => properties.onOpenSettings?.()}
			/>
		</If>
	);
}
