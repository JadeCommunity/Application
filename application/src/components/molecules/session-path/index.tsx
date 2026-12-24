import { Path } from "@jade/components/path";

import { ProjectMark } from "../../atoms/project-mark";
import { sessionPathClasses } from "./classes";

type SessionPathProperties = {
	project?: string;
	title: string;
};

/** Where a session is: its project with its mark, then its title. One without a project has only the title. */
export function SessionPath(properties: SessionPathProperties) {
	const classes = () => sessionPathClasses();

	return (
		<Path
			start={<If when={properties.project}>{(project) => <ProjectMark project={project()} />}</If>}
			parent={properties.project}
			title={properties.title}
			class={classes().base()}
		/>
	);
}
