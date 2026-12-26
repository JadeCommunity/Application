import type { MenuButtonItem } from "nsh/base";

import { t } from "nsh/i18n";

type QueueMenuOptions = {
	/** What the row can do, by its names. */
	actions: ReadonlySet<string>;

	/** What sending it now is called, which can stop the turn. */
	sendNow: string;
};

/** What a finger that stays on a row gets, in the menu of the system: what the buttons of the desktop do, and the moves. */
export function queueMenu({ actions, sendNow }: QueueMenuOptions): MenuButtonItem[] {
	const groups: MenuButtonItem[][] = [
		[
			{ id: "change", label: t("queue.change"), icon: "pencil" },
			{ id: "sendNow", label: sendNow, icon: "paperplane" },
		],
		[
			{ id: "moveUp", label: t("queue.moveUp"), icon: "arrow.up" },
			{ id: "moveDown", label: t("queue.moveDown"), icon: "arrow.down" },
		],
		[{ id: "remove", label: t("queue.remove"), icon: "trash", destructive: true }],
	];

	return groups.flatMap((group, index) => {
		const items = group.filter(({ id }) => actions.has(id));

		return items.length === 0 ? [] : [{ id: `group-${index}`, label: "", inline: true, items }];
	});
}
