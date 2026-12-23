import { Text, View } from "nsh";

import { noSessionClasses } from "./classes";

type NoSessionProperties = {
	/** Why there is nothing to show. */
	text: string;
};

/** What shows in place of the conversation when no session is open. */
export function NoSession(properties: NoSessionProperties) {
	const classes = () => noSessionClasses();

	return (
		<View class={classes().base()}>
			<Text class={classes().text()}>{properties.text}</Text>
		</View>
	);
}
