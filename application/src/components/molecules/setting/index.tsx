import type { Setting as SettingOfPage } from "../../../settings/pages";
import type { ViewRef } from "nsh";

import { SegmentedListItem } from "@jade/components/segmented-list";
import { lockIcon, triangleAlertIcon } from "@jade/icons";
import { announce, platform, signal } from "nsh";

import { SettingNote } from "../../atoms/setting-note";

type SettingProperties = {
	setting: SettingOfPage;
};

/**
 * A setting, as an item of the list of its section: what it is and what it does, with its control beside them where there is
 * room, and otherwise below. What is wrong with its value stands under both.
 */
export function Setting(properties: SettingProperties) {
	const description = signal<ViewRef | null>(null);
	const reported = signal<string>();
	const { control: Control, details: Details } = properties.setting;

	// The controls of a phone, such as a list of options, take the whole width.
	const isWide = properties.setting.wide === true || !platform.desktop;
	const problem = () => reported() ?? properties.setting.problem?.();

	const report = (next?: string) => {
		if (next !== undefined && next !== reported()) announce(next);

		reported.set(next);
	};

	const control = () =>
		Control && <Control label={properties.setting.title()} describedBy={description()} onProblem={report} />;

	return (
		<SegmentedListItem
			testID="setting"
			title={properties.setting.title()}
			detail={properties.setting.description()}
			detailRef={(text) => description.set(text)}
			trailing={isWide ? undefined : control()}
		>
			{Details && <Details />}
			{isWide ? control() : undefined}
			<If when={problem()}>{(text) => <SettingNote attention icon={triangleAlertIcon} text={text()} />}</If>
			<If when={properties.setting.note?.()}>{(text) => <SettingNote icon={lockIcon} text={text()} />}</If>
		</SegmentedListItem>
	);
}
