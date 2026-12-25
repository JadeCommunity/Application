import type { ModeChoice } from "../../../sessions/choices";
import type { ConfigurationOptionChoice } from "jade-client";

import { Icon } from "@jade/components/icon";
import { checkIcon, shieldIcon, triangleAlertIcon } from "@jade/icons";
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

/**
 * When the agent asks for permission, as the agent itself names it. A mode in which it never asks has a mark of its own
 * and says so, in the list and on the button.
 */
export function ModePicker(properties: ModePickerProperties) {
	const isOpen = signal(false);
	const isUnrestricted = () => properties.choice.mode?.unrestricted === true;
	const classes = () => modePickerClasses({ unrestricted: isUnrestricted() });
	const name = () => properties.choice.mode?.name ?? t("modePicker.none");

	const label = () =>
		isUnrestricted() ? t("modePicker.unrestrictedLabel", { mode: name() }) : t("modePicker.label", { mode: name() });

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
					label={label()}
					open={isOpen()}
					placement={properties.placement}
					align="end"
					class="shrink-0"
				>
					<Icon glyph={isUnrestricted() ? triangleAlertIcon : shieldIcon} class={classes().icon()} />
					<Text class={classes().name()}>{name()}</Text>
				</PickerButton>
			}
		>
			<Each of={properties.choice.modes} key={(mode) => mode.value}>
				{(mode) => (
					<MenuItem
						role="menuitemradio"
						checked={mode().value === properties.choice.mode?.value}
						accessibilityLabel={mode().name}
						accessibilityDescription={describe(mode())}
						class={classes().item()}
						onSelect={() => {
							properties.choice.pick(mode().value);
							properties.onPick();
						}}
					>
						<View class={classes().texts()}>
							<Text class={classes().title()}>{mode().name}</Text>
							<If when={mode().description}>{(text) => <Text class={classes().detail()}>{text()}</Text>}</If>
							<If when={mode().unrestricted}>
								<View class={classes().warning()}>
									<Icon glyph={triangleAlertIcon} size={12} class={classes().warningIcon()} />
									<Text class={classes().warningText()}>{t("modePicker.unrestricted")}</Text>
								</View>
							</If>
						</View>
						<Icon glyph={checkIcon} size={14} class={classes().check()} />
					</MenuItem>
				)}
			</Each>
		</Menu>
	);
}

/** What a mode does, in the words of its agent, and that the agent never asks in it. */
function describe({ description, unrestricted }: ConfigurationOptionChoice): string | undefined {
	const texts = [description, unrestricted ? t("modePicker.unrestricted") : undefined].filter(Boolean);

	return texts.length > 0 ? texts.join(" ") : undefined;
}
