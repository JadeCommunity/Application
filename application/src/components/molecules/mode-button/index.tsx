import type { ModeChoice } from "../../../sessions/choices";

import { Icon } from "@jade/components/icon";
import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { shieldIcon, triangleAlertIcon } from "@jade/icons";
import { signal, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { SystemButton } from "../../atoms/system-button";
import { ChoiceSheet } from "../choice-sheet";
import { modeButtonClasses } from "./classes";

type ModeButtonProperties = {
	choice: ModeChoice;

	/** Shows the shield alone, where the name has no room. */
	isBrief?: boolean;

	/** Tells how wide the button is with the name, in points. */
	onWidth?: (points: number) => void;

	/** Where it sits in its parent, as classes of layout. */
	class?: string;
};

/**
 * When the agent asks for permission, on a phone. The button always shows it, because it is what the agent may do without
 * the person (D-0170), and one in which the agent never asks has a tone and a mark of its own. The sheet has a sentence for
 * each mode, in the words of the agent.
 */
export function ModeButton(properties: ModeButtonProperties) {
	const isOpen = signal(false);
	const isUnrestricted = () => properties.choice.mode?.unrestricted === true;
	const classes = () => modeButtonClasses();
	const name = () => properties.choice.mode?.name ?? t("modePicker.none");
	const label = () =>
		isUnrestricted() ? t("modePicker.unrestrictedLabel", { mode: name() }) : t("modePicker.label", { mode: name() });

	return (
		<>
			<SystemButton
				testID="modePicker"
				tone={isUnrestricted() ? "attention" : "quiet"}
				label={label()}
				title={name()}
				symbol={isUnrestricted() ? "exclamationmark.triangle" : "shield"}
				glyph={isUnrestricted() ? triangleAlertIcon : shieldIcon}
				brief={properties.isBrief}
				onWidth={properties.onWidth}
				class={properties.class}
				onPress={() => isOpen.set(true)}
			/>
			<ChoiceSheet title={t("modePicker.title")} open={isOpen()} onClose={() => isOpen.set(false)}>
				<SegmentedList singleChoice label={t("modePicker.title")}>
					<Each of={properties.choice.modes} key={(mode) => mode.value}>
						{(mode) => (
							<SegmentedListItem
								title={mode().name}
								detail={mode().description}
								label={[mode().name, mode().description, mode().unrestricted && t("modePicker.unrestricted")]
									.filter(Boolean)
									.join(", ")}
								checked={mode().value === properties.choice.mode?.value}
								onChange={() => {
									properties.choice.pick(mode().value);
									isOpen.set(false);
								}}
							>
								{mode().unrestricted && (
									<View class={classes().warning()}>
										<Icon glyph={triangleAlertIcon} size={14} class={classes().warningIcon()} />
										<Text class={classes().warningText()}>{t("modePicker.unrestricted")}</Text>
									</View>
								)}
							</SegmentedListItem>
						)}
					</Each>
				</SegmentedList>
			</ChoiceSheet>
		</>
	);
}
