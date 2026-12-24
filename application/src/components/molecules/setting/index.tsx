import type { Setting as SettingOfPage } from "../../../settings/pages";
import type { ViewRef } from "nsh";

import { SegmentedListItem } from "@jade/components/segmented-list";
import { platform, signal } from "nsh";

type SettingProperties = {
	setting: SettingOfPage;
};

/**
 * A setting, as an item of the list of its section: what it is and what it does, with its control beside them where there is
 * room, and otherwise below.
 */
export function Setting(properties: SettingProperties) {
	const description = signal<ViewRef | null>(null);
	const Control = properties.setting.control;

	// The controls of a phone, such as a list of options, take the whole width.
	const isWide = properties.setting.wide === true || !platform.desktop;
	const control = () => <Control label={properties.setting.title()} describedBy={description()} />;

	return (
		<SegmentedListItem
			testID="setting"
			title={properties.setting.title()}
			detail={properties.setting.description()}
			detailRef={(text) => description.set(text)}
			trailing={isWide ? undefined : control()}
		>
			{isWide ? control() : undefined}
		</SegmentedListItem>
	);
}
