import type { Direction, HistorySteps } from "../../../navigation/history";
import type { ViewRef } from "nsh";

import { IconButton } from "@jade/components/icon-button";
import { arrowLeftIcon, arrowRightIcon } from "@jade/icons";
import { inputModality, keymap, View } from "nsh";
import { currentWindow } from "nsh/desktop";
import { t } from "nsh/i18n";

import { HISTORY_SHORTCUTS } from "../../../navigation/history-commands";
import { historyButtonsClasses } from "./classes";
import { HISTORY_BUTTONS_TOP, historyButtonsStart } from "./measures";

type HistoryButtonsProperties = {
	steps: HistorySteps;

	/** Whether the keys are its own. In the main window they are those of the commands, and give the keyboard to what opens. */
	takesKeys?: boolean;
};

const DIRECTIONS = [
	{ direction: "back", opposite: "forward", icon: arrowLeftIcon },
	{ direction: "forward", opposite: "back", icon: arrowRightIcon },
] as const;

/**
 * The buttons that go back and forward, at the same place in every window: after the window's own buttons, on their line.
 * They belong to the window and not to its sidebar, so they stay where they are, with the keyboard, while that goes. One
 * without a place to go to is dimmed.
 */
export function HistoryButtons(properties: HistoryButtonsProperties) {
	const classes = () => historyButtonsClasses();
	const window = currentWindow();
	const buttons = new Map<Direction, ViewRef>();

	const labelOf = (direction: Direction) => {
		const place = properties.steps.title(direction);

		return place === undefined ? t(`history.${direction}`) : t(`history.${direction}To`, { place });
	};

	/** Whether the keyboard is on one of the buttons. */
	let hasKeyboard = false;

	const take = (direction: Direction, opposite: Direction, keepsKeyboard: boolean) => {
		properties.steps.take(direction, keepsKeyboard);

		// A dimmed button loses the keyboard. The other one leads back to where the person just was.
		if (keepsKeyboard && properties.steps.title(direction) === undefined)
			queueMicrotask(() => buttons.get(opposite)?.focus());
	};

	if (properties.takesKeys)
		for (const { direction, opposite } of DIRECTIONS)
			keymap.bind(HISTORY_SHORTCUTS[direction], () => take(direction, opposite, hasKeyboard));

	return (
		<View
			role="group"
			accessibilityLabel={t("history.label")}
			class={classes().base()}
			onFocusIn={() => (hasKeyboard = true)}
			onFocusOut={() => (hasKeyboard = false)}
			style={{ left: historyButtonsStart(window.titleBar().left), top: HISTORY_BUTTONS_TOP }}
		>
			<Each of={DIRECTIONS} key={({ direction }) => direction}>
				{(each) => {
					const { direction, opposite, icon } = each();

					return (
						<IconButton
							ref={(button) => buttons.set(direction, button)}
							icon={icon}
							label={labelOf(direction)}
							keys={keymap.label(HISTORY_SHORTCUTS[direction])}
							tooltipAlign="start"
							disabled={properties.steps.title(direction) === undefined}
							onPress={() => take(direction, opposite, inputModality() === "keyboard")}
						/>
					);
				}}
			</Each>
		</View>
	);
}
