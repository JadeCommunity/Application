import type { Session } from "../../../sessions/session";

import { Text, View } from "nsh";

import { ProjectMark } from "../../atoms/project-mark";
import { sessionPathClasses } from "./classes";

type SessionPathProperties = {
	session: Session;
};

/** Where a session is: its project, then its title. */
export function SessionPath(properties: SessionPathProperties) {
	const classes = () => sessionPathClasses();

	return (
		<View class={classes().base()}>
			<ProjectMark project={properties.session.project} />
			<Text class={classes().project()}>{properties.session.project}</Text>
			<Text class={classes().separator()}>/</Text>
			<Text class={classes().title()}>{properties.session.title}</Text>
		</View>
	);
}
