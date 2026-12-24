import type { SettingsLink as LinkOfPage } from "../../../settings/pages";
import type { ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { SegmentedListItem } from "@jade/components/segmented-list";
import { chevronRightIcon } from "@jade/icons";
import { View } from "nsh";

import { settingsLinkClasses } from "./classes";

type SettingsLinkProperties = {
	link: LinkOfPage;

	/** Takes the element of the item, such as to focus it. */
	ref?: (element: ViewRef) => void;

	onPress: () => void;
};

/** An item of a section that opens another page of the settings. */
export function SettingsLink(properties: SettingsLinkProperties) {
	const classes = () => settingsLinkClasses();
	const { mark: Mark, details: Details } = properties.link;

	return (
		<SegmentedListItem
			ref={properties.ref}
			title={properties.link.title()}
			detail={properties.link.description()}
			leading={
				Mark && (
					<View class={classes().mark()}>
						<Mark />
					</View>
				)
			}
			trailing={<Icon glyph={chevronRightIcon} class={classes().arrow()} />}
			onPress={properties.onPress}
		>
			{Details && <Details />}
		</SegmentedListItem>
	);
}
