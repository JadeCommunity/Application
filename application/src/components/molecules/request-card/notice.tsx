import { Icon } from "@jade/components/icon";
import { triangleAlertIcon } from "@jade/icons";
import { Text, View } from "nsh";

import { requestCardClasses } from "./classes";

type NoticeProperties = {
	text: string;
};

/** What the person has to know before they answer, such as that a part of the request is missing. */
export function Notice(properties: NoticeProperties) {
	const classes = () => requestCardClasses();

	return (
		<View class={classes().note()}>
			<Icon glyph={triangleAlertIcon} class={classes().failureIcon()} />
			<Text class={classes().failureText()}>{properties.text}</Text>
		</View>
	);
}
