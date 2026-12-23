import type { Theme, Token } from "../../../themes/theme";

import { View } from "nsh";

import { windowPictureClasses } from "./classes";

type WindowPictureProperties = {
	/** The theme of the picture, which can be another than the one of the application. */
	theme: Theme;
};

const STATES: readonly Token[] = ["positive", "attention", "negative"];

/** A small picture of the window in the colors of a theme. */
export function WindowPicture(properties: WindowPictureProperties) {
	const classes = () => windowPictureClasses();
	const paint = (token: Token) => ({
		backgroundColor: properties.theme.colors[token],
		borderColor: properties.theme.colors.border,
	});

	return (
		<View testID="windowPicture" class={classes().base()} style={paint("background")}>
			<View class={classes().sidebar()} style={paint("sidebar")}>
				<View class={classes().search()} style={paint("muted")} />
				<View class={classes().sessions()}>
					<View class={classes().session()} style={paint("muted")} />
					<View class={classes().session()} style={paint("muted")} />
					<View class={classes().session()} style={paint("muted")} />
				</View>
			</View>
			<View class={classes().message()} style={paint("muted")} />
			<View class={classes().answer()}>
				<View class={classes().answerLine()} style={paint("foreground")} />
				<View class={classes().answerLine()} style={paint("foreground")} />
			</View>
			<View class={classes().panel()} style={paint("card")}>
				<Each of={STATES}>
					{(state) => (
						<View class={classes().state()}>
							<View class={classes().stateDot()} style={paint(state())} />
							<View class={classes().stateLine()} style={paint("card-foreground")} />
						</View>
					)}
				</Each>
			</View>
			<View class={classes().composer()} style={paint("card")}>
				<View class={classes().prompt()} style={paint("card-foreground")} />
				<View class={classes().send()} style={paint("primary")} />
			</View>
		</View>
	);
}
