import { Text, View } from "nsh";

import { ProjectMark } from "../../atoms/project-mark";
import { sessionPathClasses } from "./classes";

type SessionPathProperties = {
	project: string;
	title: string;
};

/** Where a session is: its project, then its title. */
export function SessionPath(properties: SessionPathProperties) {
	const classes = () => sessionPathClasses();

	return (
		<View class={classes().base()}>
			<ProjectMark project={properties.project} />
			<Text class={classes().project()}>{properties.project}</Text>
			<Text class={classes().separator()}>/</Text>
			<Text class={classes().title()}>{properties.title}</Text>
		</View>
	);
}
