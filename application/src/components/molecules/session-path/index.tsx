import { Path } from "@jade/components/path";
import { t } from "nsh/i18n";

import { ProjectMark } from "../../atoms/project-mark";
import { sessionPathClasses } from "./classes";

type SessionPathProperties = {
	project?: string;
	title: string;

	/** The session that started this one, in the place of the name of the project, and what brings the person back to it. */
	startedBy?: { title: string; keys?: string; open: () => void };
};

/** Where a session is: its project with its mark, then its title. One without a project has only the title. */
export function SessionPath(properties: SessionPathProperties) {
	const classes = () => sessionPathClasses();

	return (
		<Path
			start={<If when={properties.project}>{(project) => <ProjectMark project={project()} />}</If>}
			parent={properties.startedBy?.title ?? properties.project}
			onParentPress={
				properties.startedBy && {
					label: t("family.parent", { title: properties.startedBy.title }),
					keys: properties.startedBy.keys,
					run: properties.startedBy.open,
				}
			}
			title={properties.title}
			class={classes().base()}
		/>
	);
}
