import { Text, View } from "nsh";
import { t } from "nsh/i18n";

import { noSessionClasses } from "./classes";

/** What shows in place of the conversation when no session is open. */
export function NoSession() {
	const classes = () => noSessionClasses();

	return (
		<View class={classes().base()}>
			<Text class={classes().text()}>{t("noSession.text")}</Text>
		</View>
	);
}
