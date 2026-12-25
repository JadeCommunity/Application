import { Breadcrumb } from "@jade/components/breadcrumb";
import { t } from "nsh/i18n";

import { ProjectMark } from "../../atoms/project-mark";
import { sessionPathClasses } from "./classes";

type SessionPathProperties = {
	project?: string;
	title: string;
};

/** Where a session is: its project with its mark, then its title. One without a project has only the title. */
export function SessionPath(properties: SessionPathProperties) {
	const classes = () => sessionPathClasses();
	const project = () =>
		properties.project === undefined ? [] : [{ identifier: "project", title: properties.project }];

	return (
		<Breadcrumb
			start={<If when={properties.project}>{(name) => <ProjectMark project={name()} />}</If>}
			parts={[...project(), { identifier: "session", title: properties.title }]}
			label={t("breadcrumb.label")}
			moreLabel={t("breadcrumb.more")}
			class={classes().base()}
		/>
	);
}
