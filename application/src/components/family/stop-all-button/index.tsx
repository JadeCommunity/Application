import { Tooltip } from "@jade/components/tooltip";
import { Text } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { formatCount } from "../../../sessions/format";
import { stopAllClasses } from "./classes";

type StopAllButtonProperties = {
	/** Where it sits in its parent, as classes of layout. */
	class?: string;

	/** How many of the sessions that it started work or wait. */
	count: number;
	onPress: () => void;
};

/** Ends the turn of a session and of those that it started, in words, because the square beside it ends one turn alone. */
export function StopAllButton(properties: StopAllButtonProperties) {
	const classes = () => stopAllClasses();
	const hint = () => t("family.stopAllHint", { count: formatCount(properties.count) });

	return (
		<Button
			testID="stopAll"
			accessibilityDescription={hint()}
			// Under the button it would cover the row of the composer.
			tooltip={<Tooltip placement="top" label={hint()} />}
			class={classes().base({ class: properties.class })}
			onPress={properties.onPress}
		>
			<Text class={classes().label()}>{t("family.stopAll")}</Text>
		</Button>
	);
}
