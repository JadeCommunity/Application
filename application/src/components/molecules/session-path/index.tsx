import { Path } from "@jade/components/path";

import { ProjectMark } from "../../atoms/project-mark";
import { sessionPathClasses } from "./classes";

type SessionPathProperties = {
	project: string;
	title: string;
};

/** Where a session is: its project with its mark, then its title. */
export function SessionPath(properties: SessionPathProperties) {
	const classes = () => sessionPathClasses();

	return (
		<Path
			start={<ProjectMark project={properties.project} />}
			parent={properties.project}
			title={properties.title}
			class={classes().base()}
		/>
	);
}
