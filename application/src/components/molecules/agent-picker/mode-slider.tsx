import type { ModeChoice } from "../../../sessions/choices";

import { Button } from "@jade/components/button";
import { Icon } from "@jade/components/icon";
import { triangleAlertIcon } from "@jade/icons";
import { signal, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { LevelSlider } from "../level-slider";
import { agentPickerClasses } from "./classes";

type ModeSliderProperties = { choice: ModeChoice };

/**
 * The other drawing of the modes: a slider with one sentence at a time, as in the concept. A mode in which the agent never
 * asks is no stop of it. It stands under the track with its warning and a button, so that no drag takes it by the way.
 */
export function ModeSlider(properties: ModeSliderProperties) {
	const classes = () => agentPickerClasses();

	/** The mode under the thumb while the person holds that. */
	const passed = signal<string>();
	const asking = () => properties.choice.modes.filter((mode) => !mode.unrestricted);
	const shown = () => {
		const value = passed() ?? properties.choice.mode?.value;

		return asking().find((mode) => mode.value === value);
	};

	return (
		<View class="gap-2 p-2">
			<LevelSlider
				label={t("modePicker.title")}
				levels={asking()}
				value={properties.choice.mode?.value}
				onPass={(value) => passed.set(value)}
				onPick={properties.choice.pick}
			/>
			<Text class="text-muted-foreground h-8 text-xs/4">{shown()?.description}</Text>
			<Each of={properties.choice.modes.filter((mode) => mode.unrestricted)} key={(mode) => mode.value}>
				{(mode) => (
					<View class="border-border -mx-2 flex-row items-center gap-3 border-t px-2 pt-2">
						<View class={classes().modeTexts()}>
							<Text class={classes().modeTitle()}>{mode().name}</Text>
							<Text class="text-muted-foreground text-xs/4">{mode().description}</Text>
							<View class={classes().warning()}>
								<Icon glyph={triangleAlertIcon} size={12} class={classes().warningIcon()} />
								<Text class={classes().warningText()}>{t("modePicker.unrestricted")}</Text>
							</View>
						</View>
						<Button label={t("agentPicker.useMode")} onPress={() => properties.choice.pick(mode().value)} />
					</View>
				)}
			</Each>
		</View>
	);
}
