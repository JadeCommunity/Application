import type { Glyph } from "@jade/icons";
import type { ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { Tooltip } from "@jade/components/tooltip";
import { unplugIcon, xIcon } from "@jade/icons";
import { signal, Text } from "nsh";
import { Button, Tab } from "nsh/base";
import { t } from "nsh/i18n";

import { viewTabClasses } from "./classes";

type ViewTabProperties = {
	title: string;

	/** The icon of its view, or none when the view went away. */
	icon?: Glyph;

	selected: boolean;
	ref: (element: ViewRef) => void;
	onSelect: () => void;
	onClose: () => void;
};

// The most that a tab takes, max-w-40 of its classes. Only a title that is cut brings it there.
const MAXIMUM_WIDTH = 160;

export function ViewTab(properties: ViewTabProperties) {
	const classes = () => viewTabClasses();
	const cut = signal(false);

	return (
		<Tab
			ref={properties.ref}
			selected={properties.selected}
			accessibilityLabel={properties.title}
			accessibilityDescription={t("viewTab.description")}
			accessibilityActions={[{ name: "close", label: t("viewTab.closeAction") }]}
			tooltip={<Tooltip label={properties.title} disabled={!cut()} />}
			class={classes().base()}
			onLayout={({ bounds }) => cut.set(bounds.size.width >= MAXIMUM_WIDTH)}
			onPress={properties.onSelect}
			onAccessibilityAction={properties.onClose}
		>
			<Icon glyph={properties.icon ?? unplugIcon} size={14} />
			<Text class={classes().title()}>{properties.title}</Text>
			<Button
				// The keyboard closes the tab with Delete, and screen readers with an action of the tab.
				focusable={false}
				accessibilityElementsHidden
				accessibilityLabel={t("viewTab.close", { title: properties.title })}
				class={classes().close()}
				onPress={properties.onClose}
			>
				<Icon glyph={xIcon} size={14} />
			</Button>
		</Tab>
	);
}
