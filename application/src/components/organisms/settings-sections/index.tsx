import type { SettingsLink as LinkOfPage, Setting as SettingOfPage, SettingsSection } from "../../../settings/pages";
import type { ViewRef } from "nsh";

import { SegmentedList } from "@jade/components/segmented-list";
import { platform, Text, View } from "nsh";

import { EmptyState } from "../../molecules/empty-state";
import { emptyVariant } from "../../molecules/empty-state/variant";
import { Setting } from "../../molecules/setting";
import { SettingsLink } from "../../molecules/settings-link";
import { settingsSectionsClasses } from "./classes";

type SettingsSectionsProperties = {
	sections: readonly SettingsSection[];

	/** The person opens the page of a link. */
	onOpen: (page: string) => void;

	/** Takes the element of the link to a page, such as to focus it. */
	linkRef?: (page: string, element: ViewRef) => void;
};

const showsEmpty = (section: SettingsSection) => emptyVariant() !== "today" && section.empty?.() !== undefined;

/** What tells an item from the others of its section. One without a key is the same object as long as it is there. */
function keyOf(item: SettingOfPage | LinkOfPage): string | SettingOfPage {
	return "page" in item ? item.page : (item.key ?? item);
}

/** The content of a page of the settings: each section with its heading and, under it, its settings as one segmented list. */
export function SettingsSections(properties: SettingsSectionsProperties) {
	const classes = () => settingsSectionsClasses({ touch: !platform.desktop });

	return (
		<View class={classes().base()}>
			<Each of={properties.sections} key="index">
				{(section) => (
					<View class={classes().section()}>
						<View class={classes().texts()}>
							<Text role="header" accessibilityLevel={2} class={classes().title()}>
								{section().title()}
							</Text>
							<If when={showsEmpty(section()) ? undefined : section().description?.()}>
								{(description) => <Text class={classes().description()}>{description()}</Text>}
							</If>
						</View>
						<If when={showsEmpty(section()) ? section().empty?.() : undefined}>
							{(empty) => <EmptyState {...empty()} place="section" />}
						</If>
						<SegmentedList>
							<Each of={showsEmpty(section()) ? [] : section().settings} key={keyOf}>
								{(item) => {
									const current = item();

									return "page" in current ? (
										<SettingsLink
											link={item() as LinkOfPage}
											ref={(element) => properties.linkRef?.(current.page, element)}
											onPress={() => properties.onOpen(current.page)}
										/>
									) : (
										<Setting setting={item() as SettingOfPage} />
									);
								}}
							</Each>
						</SegmentedList>
					</View>
				)}
			</Each>
		</View>
	);
}
