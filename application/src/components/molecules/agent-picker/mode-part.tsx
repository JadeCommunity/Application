import type { ModeChoice } from "../../../sessions/choices";
import type { ConfigurationOptionChoice } from "jade-client";

import { Icon } from "@jade/components/icon";
import { checkIcon, chevronDownIcon, shieldIcon, triangleAlertIcon } from "@jade/icons";
import { Text, View } from "nsh";
import { Button, Menu, MenuItem, Popover } from "nsh/base";
import { t } from "nsh/i18n";

import { PICKER_MARGIN } from "../../picker-room";
import { agentPickerClasses } from "./classes";
import { ModeSlider } from "./mode-slider";
import { trial } from "./trial";

type ModePartProperties = { choice: ModeChoice };

/** From the button to the list, in points, so that the edges of the list and of the panel meet. */
const OFFSET = 5;

/**
 * What the agent may do without the person, at the foot of the panel. The mode that is on is always there with its sentence,
 * and the button opens all of them. The arrows only mark one there, so that nobody takes a mode on the way to another.
 */
export function ModePart(properties: ModePartProperties) {
	const isUnrestricted = () => properties.choice.mode?.unrestricted === true;
	const classes = () => agentPickerClasses({ unrestricted: isUnrestricted() });
	const name = () => properties.choice.mode?.name ?? t("modePicker.none");

	const label = () =>
		isUnrestricted() ? t("modePicker.unrestrictedLabel", { mode: name() }) : t("modePicker.label", { mode: name() });

	const button = () => (
		<Button testID="modes" accessibilityLabel={label()} class={classes().modeButton()}>
			<Icon glyph={isUnrestricted() ? triangleAlertIcon : shieldIcon} size={14} class={classes().modeIcon()} />
			<Text class={classes().modeTitle()}>{name()}</Text>
			<Text class={classes().modeDetail()}>
				{isUnrestricted() ? t("modePicker.unrestricted") : properties.choice.mode?.description}
			</Text>
			<Icon glyph={chevronDownIcon} size={12} class={classes().chevron()} />
		</Button>
	);

	return (
		<View class={classes().modePart()}>
			<If
				when={trial().modes === "slider"}
				else={
					<Menu
						placement="top"
						align="center"
						offset={OFFSET}
						margin={PICKER_MARGIN}
						popupClass={classes().modes()}
						popupEndingClass={classes().popupEnding()}
						trigger={button()}
					>
						<Each of={properties.choice.modes} key={(mode) => mode.value}>
							{(mode) => <ModeItem mode={mode()} choice={properties.choice} />}
						</Each>
					</Menu>
				}
			>
				<Popover
					placement="top"
					align="center"
					offset={OFFSET}
					margin={PICKER_MARGIN}
					popupClass={classes().modes()}
					popupEndingClass={classes().popupEnding()}
					trigger={button()}
				>
					<ModeSlider choice={properties.choice} />
				</Popover>
			</If>
		</View>
	);
}

type WithoutModesProperties = { agent: string };

/** Says that an agent has no permission modes, in the place where another one shows its own. */
export function WithoutModes(properties: WithoutModesProperties) {
	const classes = () => agentPickerClasses();

	return (
		<View class={classes().modePart()}>
			<View class={classes().modeless()}>
				<Text class={classes().modeDetail()}>{t("agentPicker.withoutModes", { agent: properties.agent })}</Text>
			</View>
		</View>
	);
}

type ModeItemProperties = { mode: ConfigurationOptionChoice; choice: ModeChoice };

function ModeItem(properties: ModeItemProperties) {
	const classes = () => agentPickerClasses();

	const description = () =>
		[properties.mode.description, properties.mode.unrestricted ? t("modePicker.unrestricted") : undefined]
			.filter(Boolean)
			.join(" ");

	return (
		<MenuItem
			role="menuitemradio"
			checked={properties.mode.value === properties.choice.mode?.value}
			accessibilityLabel={properties.mode.name}
			accessibilityDescription={description()}
			class={classes().modeItem()}
			onSelect={() => properties.choice.pick(properties.mode.value)}
		>
			<View class={classes().modeTexts()}>
				<Text class={classes().modeTitle()}>{properties.mode.name}</Text>
				<If when={properties.mode.description}>
					{(sentence) => <Text class={classes().modeSentence()}>{sentence()}</Text>}
				</If>
				<If when={properties.mode.unrestricted}>
					<View class={classes().warning()}>
						<Icon glyph={triangleAlertIcon} size={12} class={classes().warningIcon()} />
						<Text class={classes().warningText()}>{t("modePicker.unrestricted")}</Text>
					</View>
				</If>
			</View>
			<Icon glyph={checkIcon} size={14} class={classes().modeCheck()} />
		</MenuItem>
	);
}
