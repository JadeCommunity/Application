import type { ModeChoice } from "../../../sessions/choices";

import { Icon } from "@jade/components/icon";
import { checkIcon, shieldIcon } from "@jade/icons";
import { signal, Text, View } from "nsh";
import { Menu, MenuItem } from "nsh/base";
import { t } from "nsh/i18n";

import { PICKER_MARGIN } from "../../picker-room";
import { PickerButton } from "../picker-button";
import { modePickerClasses } from "./classes";

type ModePickerProperties = {
	choice: ModeChoice;

	/** The side of the button where the list opens. */
	placement: "top" | "bottom";

	/** The person picked a mode, and goes on to write. */
	onPick: () => void;
};

/** When the agent asks for permission, as the agent itself names it. */
export function ModePicker(properties: ModePickerProperties) {
	const isOpen = signal(false);
	const classes = () => modePickerClasses();

	return (
		<Menu
			placement={properties.placement}
			align="end"
			offset={6}
			margin={PICKER_MARGIN}
			popupClass={classes().popup()}
			popupEndingClass={classes().popupEnding()}
			onOpenChange={({ open }) => isOpen.set(open)}
			trigger={
				<PickerButton
					testID="modePicker"
					label={t("modePicker.label", { mode: properties.choice.mode.name })}
					open={isOpen()}
					placement={properties.placement}
					align="end"
					narrow
					class="shrink-0"
				>
					<Icon glyph={shieldIcon} class={classes().icon()} />
					<Text class={classes().name()}>{properties.choice.mode.name}</Text>
				</PickerButton>
			}
		>
			<Each of={properties.choice.modes} key={(mode) => mode.value}>
				{(mode) => (
					<MenuItem
						role="menuitemradio"
						checked={mode().value === properties.choice.mode.value}
						accessibilityLabel={mode().name}
						accessibilityDescription={mode().description ?? undefined}
						class={classes().item()}
						onSelect={() => {
							properties.choice.pick(mode().value);
							properties.onPick();
						}}
					>
						<View class={classes().texts()}>
							<Text class={classes().title()}>{mode().name}</Text>
							<If when={mode().description}>{(text) => <Text class={classes().detail()}>{text()}</Text>}</If>
						</View>
						<Icon glyph={checkIcon} size={14} class={classes().check()} />
					</MenuItem>
				)}
			</Each>
		</Menu>
	);
}
