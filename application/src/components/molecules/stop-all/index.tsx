import { Tooltip } from "@jade/components/tooltip";
import { Text } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { formatCount } from "../../../sessions/format";
import { stopAllClasses } from "./classes";

type StopAllProperties = {
	/** How many sessions under it did not end. */
	count: number;

	/** Where it sits in its parent, as classes of layout. */
	class?: string;

	onPress: () => void;
};

/** Ends the turn of a session and of all under it, in words, because the square beside it ends one turn alone. */
export function StopAll(properties: StopAllProperties) {
	const classes = () => stopAllClasses();
	const hint = () => t("started.stopAllHint", { count: formatCount(properties.count) });
	const tooltip = <Tooltip placement="top" label={hint()} />;

	return (
		<Button
			testID="stopAll"
			accessibilityDescription={hint()}
			// Under the button it would cover the row of the composer.
			tooltip={tooltip}
			class={classes().base({ class: properties.class })}
			onPress={properties.onPress}
		>
			<Text class={classes().label()}>{t("started.stopAll")}</Text>
		</Button>
	);
}
