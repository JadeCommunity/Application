import type { Theme, Token } from "../../../themes/theme";

import { View } from "nsh";

import { themeSwatchClasses } from "./classes";

type ThemeSwatchProperties = {
	/** The theme whose colors it has, which can be another than the one of the application. */
	theme: Theme;
};

const DOTS: readonly Token[] = ["foreground", "primary", "attention"];

/** A few colors of a theme on its background, to know it by before it is chosen. */
export function ThemeSwatch(properties: ThemeSwatchProperties) {
	const classes = () => themeSwatchClasses();
	const color = (token: Token) => properties.theme.colors[token];

	return (
		<View
			testID="themeSwatch"
			class={classes().base()}
			style={{ backgroundColor: color("background"), borderColor: color("border") }}
		>
			<Each of={DOTS}>{(token) => <View class={classes().dot()} style={{ backgroundColor: color(token()) }} />}</Each>
		</View>
	);
}
