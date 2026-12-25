import { expect, test } from "bun:test";

import manifest from "@jade/plugins/plugins/jade-themes/plugin.toml";

import { bundledThemes } from "../src/themes/bundled";
import { refusedTokens } from "../src/themes/theme";

const themes = [...bundledThemes.dark, ...bundledThemes.light];

test("the application comes with every theme of the default theme plugin", () => {
	const listed = (manifest as { themes: string[] }).themes.map((path) => `jade-themes/${path}`);

	expect(new Set(themes.map(({ identifier }) => identifier))).toEqual(new Set(listed));
});

test("each theme has the name and the kind of its file, and every token", async () => {
	for (const { identifier, theme } of themes) {
		const file = Bun.resolveSync(`@jade/plugins/plugins/${identifier}`, import.meta.dir);

		expect(theme).toEqual(await Bun.file(file).json());
		expect(refusedTokens(theme)).toEqual([]);
	}
});
