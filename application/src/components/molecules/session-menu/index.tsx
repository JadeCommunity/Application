import type { Session, Settling } from "../../../sessions/session";
import type { Glyph } from "@jade/icons";
import type { JSX } from "nsh";
import type { MenuButtonItem } from "nsh/base";

import { Icon } from "@jade/components/icon";
import { trash2Icon } from "@jade/icons";
import { Text } from "nsh";
import { ContextMenu, MenuItem, MenuSeparator } from "nsh/base";
import { t } from "nsh/i18n";

import { settlingName, settlingOf } from "../../../sessions/session";
import { SETTLING_ICONS, SETTLING_SYMBOLS } from "../../settling-icons";
import { sessionMenuClasses } from "./classes";

export type SessionMenuAction = {
	name: "settling" | "delete";
	label: string;
	icon: Glyph;

	/** Its symbol in the menu of iOS. */
	symbol: string;
	isDestructive?: boolean;
	run: () => void;
};

type SessionActions = {
	onSettling: (settling: Settling) => void;

	/** Deletes the session after a question. */
	onDelete: () => void;
};

/** What a person can do with a session now, from its row. There is nothing while its host is away. */
export function sessionMenuActions(session: Session, { onSettling, onDelete }: SessionActions): SessionMenuAction[] {
	const settling = settlingOf(session);

	if (!settling) return [];

	const name = settlingName(session);

	return [
		{
			name: "settling",
			label: t(`session.${name}`),
			icon: SETTLING_ICONS[name],
			symbol: SETTLING_SYMBOLS[name],
			run: () => onSettling(settling),
		},
		{
			name: "delete",
			label: t("session.delete"),
			icon: trash2Icon,
			symbol: "trash",
			isDestructive: true,
			run: onDelete,
		},
	];
}

/** The same for the menu of the system, with what destroys something apart from the rest. */
export function systemMenuItems(actions: readonly SessionMenuAction[]): MenuButtonItem[] {
	return [false, true].flatMap((isDestructive) => {
		const items = actions.flatMap(({ name, label, symbol, isDestructive: destroys = false }) =>
			destroys === isDestructive ? [{ id: name, label, icon: symbol, destructive: isDestructive }] : [],
		);

		return items.length === 0 ? [] : [{ id: `group-${isDestructive}`, label: "", inline: true, items }];
	});
}

type SessionMenuProperties = {
	actions: readonly SessionMenuAction[];

	/** A finger does something else with the row now. */
	disabled?: boolean;

	/** The row that the menu is about. */
	trigger: JSX.Element;
};

/** The menu of the row of a session: the second button of a pointer opens it, and a finger that stays on the row. */
export function SessionMenu(properties: SessionMenuProperties) {
	const classes = () => sessionMenuClasses();

	return (
		<ContextMenu
			popupClass={classes().menu()}
			popupEndingClass={classes().menuEnding()}
			disabled={properties.disabled === true || properties.actions.length === 0}
			trigger={properties.trigger}
			items={systemMenuItems(properties.actions)}
			onSelect={({ id }) => properties.actions.find(({ name }) => name === id)?.run()}
		>
			<Each of={properties.actions} key={(action) => action.name}>
				{(action) => {
					const itemClasses = () => sessionMenuClasses({ isDestructive: action().isDestructive });

					return (
						<>
							<If when={action().isDestructive}>
								<MenuSeparator class={itemClasses().separator()} />
							</If>
							<MenuItem class={itemClasses().item()} onSelect={() => action().run()}>
								<Icon glyph={action().icon} size={14} class={itemClasses().icon()} />
								<Text class={itemClasses().text()}>{action().label}</Text>
							</MenuItem>
						</>
					);
				}}
			</Each>
		</ContextMenu>
	);
}
