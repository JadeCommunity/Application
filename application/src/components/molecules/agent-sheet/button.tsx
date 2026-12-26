import type { ModeChoice, ModelChoice } from "../../../sessions/choices";

import { shieldIcon, triangleAlertIcon } from "@jade/icons";
import { linkedSignal } from "nsh";
import { t } from "nsh/i18n";

import { SystemButton } from "../../atoms/system-button";

type AgentButtonProperties = {
	model?: ModelChoice;
	mode?: ModeChoice;

	/** Shows the shield alone, where the model has no room. */
	isBrief?: boolean;

	/** The room for the button, in points. The name of the mode goes first when it is not enough. */
	room?: number;

	/** Where it sits in its parent, as classes of layout. */
	class?: string;

	onPress: () => void;
};

/**
 * What a session runs with, in one button of a phone: the shield of the permission mode, the model and its effort, and the name
 * of the mode where it has room. A mode in which the agent never asks has a tone and a sign of its own in every form.
 */
export function AgentButton(properties: AgentButtonProperties) {
	const isUnrestricted = () => properties.mode?.mode?.unrestricted === true;
	const model = () => properties.model?.model?.name ?? t("modelPicker.none");
	const mode = () => properties.mode && (properties.mode.mode?.name ?? t("modePicker.none"));
	const names = () => [model(), properties.model?.effort?.name, mode()].filter(Boolean).join(", ");

	/** How wide the button is with every name, which stays known while one of them is gone. */
	const wholeWidth = linkedSignal(() => {
		names();

		return 0;
	});

	const hasMode = () => wholeWidth() <= (properties.room ?? Infinity);
	const detail = () => [properties.model?.effort?.name, hasMode() ? mode() : undefined].filter(Boolean).join(" · ");

	const label = () =>
		t("agentPicker.label", {
			names: isUnrestricted() ? `${names()}. ${t("modePicker.unrestricted")}` : names(),
		});

	const symbol = () => (isUnrestricted() ? "exclamationmark.triangle" : "shield");

	return (
		<SystemButton
			testID="agentPicker"
			tone={isUnrestricted() ? "attention" : "quiet"}
			label={label()}
			title={model()}
			detail={detail() || undefined}
			symbol={properties.mode && symbol()}
			glyph={properties.mode && (isUnrestricted() ? triangleAlertIcon : shieldIcon)}
			brief={properties.isBrief}
			onWidth={(points) => {
				if (hasMode()) wholeWidth.set(points);
			}}
			class={properties.class}
			onPress={properties.onPress}
		/>
	);
}
