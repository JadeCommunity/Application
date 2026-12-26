import type { Session } from "../../../sessions/session";
import type { MenuButtonItem } from "nsh/base";

import { t } from "nsh/i18n";

import { nameProject } from "../../../sessions/state";

/**
 * Where a session is, as items of a menu of the system: its project with its host, which only says so, and the sessions that
 * it comes from. Each of those has its own identifier.
 */
export function placeItems({ project, host }: Session, origins: readonly Session[]): MenuButtonItem[] {
	const place = { id: "place", label: nameProject(project), subtitle: host, icon: "folder", disabled: true };

	if (origins.length === 0) return [place];

	return [
		place,
		{
			id: "origins",
			label: t("titleMenu.origins"),
			inline: true,
			items: origins.map(({ identifier, title }) => ({ id: identifier, label: title, icon: "arrow.turn.left.up" })),
		},
	];
}
