import type { InstalledTheme } from "./installed";
import type { Theme, ThemeKind } from "./theme";

import ayuDark from "@jade/plugins/plugins/jade-themes/themes/ayu-dark.json";
import ayuLight from "@jade/plugins/plugins/jade-themes/themes/ayu-light.json";
import ayuMirage from "@jade/plugins/plugins/jade-themes/themes/ayu-mirage.json";
import catppuccinFrappe from "@jade/plugins/plugins/jade-themes/themes/catppuccin-frappe.json";
import catppuccinLatte from "@jade/plugins/plugins/jade-themes/themes/catppuccin-latte.json";
import catppuccinMacchiato from "@jade/plugins/plugins/jade-themes/themes/catppuccin-macchiato.json";
import catppuccinMocha from "@jade/plugins/plugins/jade-themes/themes/catppuccin-mocha.json";
import dracula from "@jade/plugins/plugins/jade-themes/themes/dracula.json";
import everforestDark from "@jade/plugins/plugins/jade-themes/themes/everforest-dark.json";
import everforestLight from "@jade/plugins/plugins/jade-themes/themes/everforest-light.json";
import githubDark from "@jade/plugins/plugins/jade-themes/themes/github-dark.json";
import githubLight from "@jade/plugins/plugins/jade-themes/themes/github-light.json";
import gruvboxDark from "@jade/plugins/plugins/jade-themes/themes/gruvbox-dark.json";
import gruvboxLight from "@jade/plugins/plugins/jade-themes/themes/gruvbox-light.json";
import kanagawaDragon from "@jade/plugins/plugins/jade-themes/themes/kanagawa-dragon.json";
import kanagawaLotus from "@jade/plugins/plugins/jade-themes/themes/kanagawa-lotus.json";
import kanagawaWave from "@jade/plugins/plugins/jade-themes/themes/kanagawa-wave.json";
import monokai from "@jade/plugins/plugins/jade-themes/themes/monokai.json";
import nord from "@jade/plugins/plugins/jade-themes/themes/nord.json";
import oneDark from "@jade/plugins/plugins/jade-themes/themes/one-dark.json";
import oneLight from "@jade/plugins/plugins/jade-themes/themes/one-light.json";
import rosePineDawn from "@jade/plugins/plugins/jade-themes/themes/rose-pine-dawn.json";
import rosePineMoon from "@jade/plugins/plugins/jade-themes/themes/rose-pine-moon.json";
import rosePine from "@jade/plugins/plugins/jade-themes/themes/rose-pine.json";
import solarizedDark from "@jade/plugins/plugins/jade-themes/themes/solarized-dark.json";
import solarizedLight from "@jade/plugins/plugins/jade-themes/themes/solarized-light.json";
import tokyoNightDay from "@jade/plugins/plugins/jade-themes/themes/tokyo-night-day.json";
import tokyoNightMoon from "@jade/plugins/plugins/jade-themes/themes/tokyo-night-moon.json";
import tokyoNightStorm from "@jade/plugins/plugins/jade-themes/themes/tokyo-night-storm.json";
import tokyoNight from "@jade/plugins/plugins/jade-themes/themes/tokyo-night.json";

import { defaultThemes } from "./theme";

/** The themes of the default theme plugin, by the name of their file and in the order in which its `plugin.toml` has them. */
const files: Readonly<Record<ThemeKind, Readonly<Record<string, Omit<Theme, "kind">>>>> = {
	dark: {
		"jade-dark": defaultThemes.dark,
		"ayu-dark": ayuDark,
		"ayu-mirage": ayuMirage,
		"catppuccin-frappe": catppuccinFrappe,
		"catppuccin-macchiato": catppuccinMacchiato,
		"catppuccin-mocha": catppuccinMocha,
		dracula,
		"everforest-dark": everforestDark,
		"github-dark": githubDark,
		"gruvbox-dark": gruvboxDark,
		"kanagawa-dragon": kanagawaDragon,
		"kanagawa-wave": kanagawaWave,
		monokai,
		nord,
		"one-dark": oneDark,
		"rose-pine": rosePine,
		"rose-pine-moon": rosePineMoon,
		"solarized-dark": solarizedDark,
		"tokyo-night": tokyoNight,
		"tokyo-night-moon": tokyoNightMoon,
		"tokyo-night-storm": tokyoNightStorm,
	},
	light: {
		"jade-light": defaultThemes.light,
		"ayu-light": ayuLight,
		"catppuccin-latte": catppuccinLatte,
		"everforest-light": everforestLight,
		"github-light": githubLight,
		"gruvbox-light": gruvboxLight,
		"kanagawa-lotus": kanagawaLotus,
		"one-light": oneLight,
		"rose-pine-dawn": rosePineDawn,
		"solarized-light": solarizedLight,
		"tokyo-night-day": tokyoNightDay,
	},
};

const installed = (kind: ThemeKind): InstalledTheme[] =>
	Object.entries(files[kind]).map(([file, theme]) => ({
		identifier: `jade-themes/themes/${file}.json`,
		theme: { ...theme, kind },
	}));

/** The themes that come with the application, with the default one of each kind first (D-0157). */
export const bundledThemes: Readonly<Record<ThemeKind, readonly InstalledTheme[]>> = {
	dark: installed("dark"),
	light: installed("light"),
};
