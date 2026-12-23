import type { Session } from "../../../sessions/session";

import { Text, View } from "nsh";

import { ProjectMark } from "../../atoms/project-mark";
import { sessionOptionClasses } from "./classes";

type SessionOptionProperties = {
	session: Session;

	/** Its state in words. */
	state: string;

	/** Whether it waits for the person and is not the one in front of them. */
	waiting: boolean;
};

/** What the row of a session holds in the command center, in one line: its project's mark, its title and its state. */
export function SessionOption(properties: SessionOptionProperties) {
	const classes = () => sessionOptionClasses();

	return (
		<View class={classes().base()}>
			<ProjectMark project={properties.session.project} />
			<View class={classes().name()}>
				<Text class={classes().title()}>{properties.session.title}</Text>
				<Text class={classes().project()}>{properties.session.project}</Text>
			</View>
			<If when={properties.waiting}>
				<View class={classes().mark()} />
			</If>
			<Text class={classes().state()}>{properties.state}</Text>
		</View>
	);
}
