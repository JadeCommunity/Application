import { defaultThemes, nshTheme } from "../src/themes/theme";

// nsh.json names this file. NSH takes from it the tokens that its check of classes and the types of token() know, so the
// build writes it from the default theme plugin, and the repository keeps no copy of the colors.
await Bun.write(new URL("../theme.json", import.meta.url), `${JSON.stringify(nshTheme(defaultThemes), null, "\t")}\n`);
