import type { Glyph } from "@jade/icons";
import type { ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { unplugIcon, xIcon } from "@jade/icons";
import { signal, Text, View } from "nsh";
import { Button, Tab } from "nsh/base";
import { t } from "nsh/i18n";

import { commandKeys } from "../../../commands/registry";
import { viewTabClasses } from "./classes";

type ViewTabProperties = {
	/** The title of its view, whose end is cut in a tab without the room for it. */
	name: string;

	/** Its number among the tabs of its view, from the second one on. */
	number?: number;

	/** The name and the number in one text. */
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

	// The pointer is over the tab while it is over its cross, which has a tooltip of its own, and one shows at a time.
	const rests = signal(false);
	const overClose = signal(false);
	const closeLabel = () => t("viewTab.close", { title: properties.title });

	return (
		<Tab
			ref={properties.ref}
			selected={properties.selected}
			accessibilityLabel={properties.title}
			accessibilityDescription={t("viewTab.description")}
			accessibilityActions={[{ name: "close", label: t("viewTab.closeAction") }]}
			tooltip={
				<Tooltip
					label={properties.title}
					disabled={!cut()}
					open={rests() && !overClose()}
					onOpenChange={(open) => rests.set(open)}
				/>
			}
			class={classes().base()}
			onPress={properties.onSelect}
			onAccessibilityAction={properties.onClose}
		>
			<Icon glyph={properties.icon ?? unplugIcon} size={14} />
			<View class={classes().heading()}>
				<SingleLine text={properties.name} class={classes().name()} onCutChange={(isCut) => cut.set(isCut)} />
				<If when={properties.number}>{(number) => <Text class={classes().number()}>{String(number())}</Text>}</If>
			</View>
			<Button
				// The keyboard closes the tab with Delete, and screen readers with an action of the tab.
				focusable={false}
				accessibilityElementsHidden
				accessibilityLabel={closeLabel()}
				// The row can scroll until only the cross of a tab is in sight.
				tooltip={
					<Tooltip
						label={closeLabel()}
						keys={properties.selected ? commandKeys("viewPanel.closeTab") : undefined}
						align="end"
					/>
				}
				class={classes().close()}
				onMouseEnter={() => overClose.set(true)}
				onMouseLeave={() => overClose.set(false)}
				onPress={properties.onClose}
			>
				<Icon glyph={xIcon} size={14} />
			</Button>
		</Tab>
	);
}
