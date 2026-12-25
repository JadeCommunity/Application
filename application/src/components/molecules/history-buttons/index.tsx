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

	const press = (direction: Direction, opposite: Direction) => {
		const isKeyboard = inputModality() === "keyboard";

		properties.steps.take(direction, isKeyboard);

		// A dimmed button loses the keyboard. The other one leads back to where the person just was.
		if (isKeyboard && properties.steps.title(direction) === undefined)
			queueMicrotask(() => buttons.get(opposite)?.focus());
	};

	return (
		<View
			role="group"
			accessibilityLabel={t("history.label")}
			class={classes().base()}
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
							onPress={() => press(direction, opposite)}
						/>
					);
				}}
			</Each>
		</View>
	);
}
