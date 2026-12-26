import type { MenuItem } from "nsh/desktop";

import { host, Storage } from "nsh";
import { Menu } from "nsh/desktop";

import { sessions as fixtures, newProjects, requests } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";
import { openWindow } from "../../src/window";

type Entry = Exclude<MenuItem, { type: "separator" }>;

const [first] = fixtures;

/** The first session started another one, so it has a view, when the test asks for that. */
const started =
	(await Storage.getItem("hasView")) === null ? [] : [{ ...first, identifier: "started", parent: first.identifier }];

let shown: readonly MenuItem[] = [];

/** The entry at a path such as `["File", "New Session"]`. */
function find(path: readonly string[], items: Entry["submenu"] = shown): Entry | undefined {
	const [label, ...rest] = path;

	for (const item of items ?? []) {
		if (!item || "type" in item || item.label !== label) continue;

		return rest.length === 0 ? item : find(rest, item.submenu);
	}

	return undefined;
}

// `nsh test` gives no way to read the menu of the application or to choose from it, so the test does both here.
host.on<string[]>("choose", (path) => find(path)?.onSelect?.());

await openWindow(createSamples([...fixtures, ...started], { newProjects, requests }), {
	showMenu: (items) => {
		shown = items;
		void Storage.setItem("menu", JSON.stringify(items));

		// The keys go to this one.
		Menu.setApplicationMenu(items);
	},
});
