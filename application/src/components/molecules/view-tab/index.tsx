import type { Glyph } from "@jade/icons";
import type { ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { unplugIcon, xIcon } from "@jade/icons";
import { signal } from "nsh";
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
			onPress={properties.onSelect}
			onAccessibilityAction={properties.onClose}
		>
			<Icon glyph={properties.icon ?? unplugIcon} size={14} />
			<SingleLine text={properties.title} class={classes().title()} onCutChange={(isCut) => cut.set(isCut)} />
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
