import type { Session } from "../../../sessions/session";
import type { CurrentTurn } from "jade-client";

import { Button } from "@jade/components/button";
import { Text, View } from "nsh";
import { t } from "nsh/i18n";

import { nameAgent } from "../../../sessions/agents";
import { familyOf, liveOf } from "../../../sessions/family";
import { formatCount } from "../../../sessions/format";
import { FamilyToolsContext } from "../context";
import { StateMark } from "../state-mark";
import { restLineClasses } from "./classes";

type RestLineProperties = {
	session: Session;
	turn: CurrentTurn;
};

/**
 * Says at the end of a conversation that the session waits for those that it started, with the button that stops all of
 * them. While a turn of its own runs, that button is beside the one that ends the turn.
 */
export function RestLine(properties: RestLineProperties) {
	const familyTools = FamilyToolsContext();
	const classes = () => restLineClasses();
	const live = () => liveOf(familyOf(familyTools.families(), properties.session.identifier)).length;
	const isStopped = () => properties.turn.stopReason === "cancelled";

	const text = () => {
		if (!isStopped()) return t("family.rests", { agent: nameAgent(properties.session.agent) });

		return live() === 1 ? t("family.oneGoesOn") : t("family.goOn", { count: formatCount(live()) });
	};

	return (
		<If when={live() > 0 && properties.turn.state === "idle"}>
			<View testID="restLine" class={classes().base()}>
				<StateMark standing="resting" />
				<Text class={classes().text()}>{text()}</Text>
				<Button
					label={live() === 1 ? t("family.stopOther") : t("family.stopAllCount", { count: formatCount(live()) })}
					class={classes().stop()}
					onPress={() => familyTools.stopAll(properties.session.identifier)}
				/>
			</View>
		</If>
	);
}
