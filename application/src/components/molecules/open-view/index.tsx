import type { SessionView } from "../../../views/registry";

import { Icon } from "@jade/components/icon";
import { IconButton } from "@jade/components/icon-button";
import { plusIcon } from "@jade/icons";
import { signal, Text } from "nsh";
import { Menu, MenuItem } from "nsh/base";
import { t } from "nsh/i18n";

import { openViewClasses } from "./classes";

type OpenViewProperties = {
	/** The views that can be opened. There is at least one. */
	views: readonly SessionView[];

	onOpen: (view: SessionView) => void;
};

/** The button that opens a view in a new tab. It lists the views when there is more than one. */
export function OpenView(properties: OpenViewProperties) {
	const classes = () => openViewClasses();
	const listed = signal(false);
	const openFirst = () => {
		const [view] = properties.views;

		properties.onOpen(view);
	};

	return (
		<If
			when={properties.views.length === 1}
			else={
				<Menu
					trigger={
						<IconButton
							icon={plusIcon}
							label={t("viewPanel.open")}
							tooltipAlign="end"
							expanded={listed()}
							onPress={() => {}}
						/>
					}
					open={listed()}
					onOpenChange={({ open }) => listed.set(open)}
					align="end"
					offset={4}
					popupClass={classes().popup()}
					popupStartingClass={classes().popupStarting()}
					popupEndingClass={classes().popupEnding()}
				>
					<Each of={properties.views}>
						{(view) => (
							<MenuItem class={classes().item()} onSelect={() => properties.onOpen(view())}>
								<Icon glyph={view().icon} />
								<Text class={classes().title()}>{view().title()}</Text>
							</MenuItem>
						)}
					</Each>
				</Menu>
			}
		>
			<IconButton icon={plusIcon} label={t("viewPanel.open")} tooltipAlign="end" onPress={openFirst} />
		</If>
	);
}
