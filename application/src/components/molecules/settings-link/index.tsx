import type { SettingsLink as LinkOfPage } from "../../../settings/pages";
import type { ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { SegmentedListItem } from "@jade/components/segmented-list";
import { chevronRightIcon } from "@jade/icons";
import { View } from "nsh";

import { besideLine } from "../../text-size";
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

	const name = () => {
		const { title, description, facts } = properties.link;

		return [title(), description(), ...(facts?.() ?? [])].filter(Boolean).join(", ");
	};

	return (
		<SegmentedListItem
			ref={properties.ref}
			title={properties.link.title()}
			label={name()}
			detail={properties.link.description() || undefined}
			leading={
				Mark && (
					<View class={classes().mark()} style={besideLine(22)}>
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
