import type { SessionView } from "../views/registry";
import type { Accessor } from "nsh";

import { signal } from "nsh";

/** A view that is open in the panel of a session. */
export type PanelTab = {
	identifier: string;

	/** The identifier of the view it shows. Several tabs can show the same one. */
	view: string;

	/** The title of the view when the tab opened, for when the view goes away. */
	title: string;

	/** Its number among the tabs of the same view, from 1. It stays as others close, and the next tab takes a free one. */
	number: number;
};

/** What a tab shows: the title of its view, and a number from the second tab of that view on. */
export function tabParts(tab: PanelTab, view: SessionView | undefined): { name: string; number?: number } {
	return { name: view?.title() ?? tab.title, number: tab.number === 1 ? undefined : tab.number };
}

/** The whole title of a tab, in one text. */
export function tabTitle(tab: PanelTab, view: SessionView | undefined): string {
	const { name, number } = tabParts(tab, view);

	return number === undefined ? name : `${name} ${number}`;
}

/** The panel beside the conversation of a session. */
export type SessionPanel = {
	/** The identifier of the session. */
	session: string;

	open: boolean;
	tabs: PanelTab[];

	/** The identifier of the tab in front. There is one whenever there are tabs. */
	selected?: string;
};

/** What the sessions keep in their panels while the application runs. */
type Panels = {
	/** Those that were opened once, in that order. */
	all: Accessor<SessionPanel[]>;

	/** The panel of a session, which starts closed and without tabs. */
	find: (session: string) => SessionPanel;

	setOpen: (session: string, open: boolean) => void;

	openView: (session: string, view: SessionView) => void;

	selectTab: (session: string, tab: string) => void;

	closeTab: (session: string, tab: string) => void;
};

export function createPanels(): Panels {
	const all = signal<SessionPanel[]>([]);
	let openedTabs = 0;

	const find = (session: string) =>
		all().find((panel) => panel.session === session) ?? { session, open: false, tabs: [] };

	const replace = (panel: SessionPanel) => {
		all.update((panels) =>
			panels.some((candidate) => candidate.session === panel.session)
				? panels.map((candidate) => (candidate.session === panel.session ? panel : candidate))
				: [...panels, panel],
		);
	};

	const openView: Panels["openView"] = (session, view) => {
		const { tabs } = find(session);
		const held = view.isSingle === true && tabs.find((tab) => tab.view === view.identifier);

		if (held) return replace({ session, open: true, tabs, selected: held.identifier });

		openedTabs += 1;

		const tab = {
			identifier: String(openedTabs),
			view: view.identifier,
			title: view.title(),
			number: freeNumber(tabs.filter((other) => other.view === view.identifier)),
		};

		replace({ session, open: true, tabs: [...tabs, tab], selected: tab.identifier });
	};

	const closeTab: Panels["closeTab"] = (session, tab) => {
		const panel = find(session);
		const index = panel.tabs.findIndex((candidate) => candidate.identifier === tab);

		if (index === -1) return;

		const tabs = panel.tabs.toSpliced(index, 1);
		const neighbor = tabs[index] ?? tabs.at(-1);

		replace({
			session,
			open: panel.open && tabs.length > 0,
			tabs,
			selected: panel.selected === tab ? neighbor?.identifier : panel.selected,
		});
	};

	return {
		all,
		find,
		setOpen: (session, open) => replace({ ...find(session), open }),
		openView,
		selectTab: (session, tab) => replace({ ...find(session), selected: tab }),
		closeTab,
	};
}

function freeNumber(tabs: PanelTab[]): number {
	const taken = new Set(tabs.map((tab) => tab.number));

	let number = 1;
	while (taken.has(number)) number += 1;

	return number;
}
