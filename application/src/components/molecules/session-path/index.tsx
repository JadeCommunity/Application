import type { ProjectLook } from "../../../sessions/project-look";
import type { Session } from "../../../sessions/session";

import { Breadcrumb } from "@jade/components/breadcrumb";
import { t } from "nsh/i18n";

import { ProjectMark } from "../../atoms/project-mark";
import { sessionPathClasses } from "./classes";

type SessionPathProperties = {
	project?: ProjectLook;
	title: string;

	/** The sessions that it comes from, from the first one on. A press on one opens it. */
	origins?: readonly Session[];
	onOpen?: (session: string) => void;
};

/**
 * Where a session is: its project with its mark, the sessions that it comes from, and its title. One without a project
 * begins with the first of those.
 */
export function SessionPath(properties: SessionPathProperties) {
	const classes = () => sessionPathClasses();
	const project = () =>
		properties.project === undefined ? [] : [{ identifier: "project", title: properties.project.name }];

	const origins = () =>
		(properties.origins ?? []).map(({ identifier, title }) => ({
			identifier,
			title,
			onPress: () => properties.onOpen?.(identifier),
		}));

	return (
		<Breadcrumb
			start={<If when={properties.project}>{(project) => <ProjectMark project={project()} />}</If>}
			parts={[...project(), ...origins(), { identifier: "session", title: properties.title }]}
			label={t("breadcrumb.label")}
			moreLabel={t("breadcrumb.more")}
			class={classes().base()}
		/>
	);
}
