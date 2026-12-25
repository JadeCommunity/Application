import type { HistorySteps } from "../navigation/history";
import type { SettingsPage } from "./pages";
import type { Accessor } from "nsh";

import { createHistory } from "../navigation/history";

/** A page of the settings where the person was. */
export type SettingsPlace = {
	page: string;

	/** How far the person scrolled it, in points. Nothing follows this value. */
	offset: number;
};

/** The pages that the window of the settings showed since it opened. */
export type SettingsHistory = HistorySteps & {
	/** The place where the person is. */
	current: () => SettingsPlace | undefined;

	/** The settings show a page. They are `open` already, or start with it and with no other place. */
	keep: (page: string, open: boolean) => void;

	/** Goes up to a page that leads to the open one. */
	goUp: (page: string) => void;
};

/** `show` changes the page of the settings. */
export function createSettingsHistory(
	pages: Accessor<readonly SettingsPage[]>,
	show: (page: string) => void,
): SettingsHistory {
	const find = (place: SettingsPlace | undefined) => pages().find((page) => page.identifier === place?.page);
	const history = createHistory<SettingsPlace>({
		exists: (place) => find(place) !== undefined,
		isSame: (first, second) => first.page === second.page,
	});

	return {
		current: history.current,
		title: (direction) => find(history.next(direction))?.title(),
		take: (direction) => {
			const place = history.go(direction);

			if (place) show(place.page);
		},
		keep: (page, open) => {
			const place = { page, offset: 0 };

			if (open) return history.visit(place);

			history.restart(place);
		},
		goUp: (page) => {
			history.returnTo({ page, offset: 0 });
			show(page);
		},
	};
}
