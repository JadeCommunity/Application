import type { AppearanceMode } from "../../../preferences/preferences";
import type { Themes } from "../../../themes/theme";
import type { ViewRef } from "nsh";

import { platform, Text, View } from "nsh";
import { Radio, RadioGroup } from "nsh/base";
import { t } from "nsh/i18n";

import { appearanceModes } from "../../../preferences/preferences";
import { WindowPicture } from "../../atoms/window-picture";
import { appearanceModePickerClasses } from "./classes";

type AppearanceModePickerProperties = {
	value: AppearanceMode;

	/** The themes that the pictures show. */
	themes: Themes;

	/** What the choice is about, for screen readers. */
	label: string;

	/** The element whose text says what System does. Screen readers read it with that mode alone. */
	describedBy?: ViewRef | null;

	onChange: (value: AppearanceMode) => void;
};

/** The largest text size in which the longest of the names has room under its picture. */
const MOST_NAME_SCALE = 1.5;

// NSH has no class for a clip. The left half goes on a little under the right one, so that nothing shows between them.
const LEFT_HALF = "inset(0 49% 0 0)";
const RIGHT_HALF = "inset(0 0 0 50%)";

/** The choice of the appearance, from a picture of the window in each. */
export function AppearanceModePicker(properties: AppearanceModePickerProperties) {
	const classes = () => appearanceModePickerClasses();

	return (
		<RadioGroup axis="horizontal" accessibilityLabel={properties.label} class={classes().base()}>
			<Each of={appearanceModes}>
				{(mode) => (
					<Radio
						checked={mode() === properties.value}
						accessibilityDescribedBy={mode() === "system" ? properties.describedBy : undefined}
						onChange={() => properties.onChange(mode())}
						class={classes().card()}
					>
						<If
							when={mode() === "system"}
							else={<WindowPicture theme={properties.themes[mode() === "dark" ? "dark" : "light"]} />}
						>
							<View>
								<View style={{ clipPath: LEFT_HALF }}>
									<WindowPicture theme={properties.themes.light} />
								</View>
								<View class={classes().rightHalf()} style={{ clipPath: RIGHT_HALF }}>
									<WindowPicture theme={properties.themes.dark} />
								</View>
							</View>
						</If>
						<Text
							class={classes().name()}
							// A word of a large text would break in its middle under a picture, and the three keep one size.
							maxFontSizeMultiplier={platform.desktop ? undefined : MOST_NAME_SCALE}
							adjustsFontSizeToFit={!platform.desktop}
							minimumFontScale={0.4}
							style={platform.desktop ? undefined : { numberOfLines: 1 }}
						>
							{t(`settings.appearance.mode.${mode()}`)}
						</Text>
					</Radio>
				)}
			</Each>
		</RadioGroup>
	);
}
