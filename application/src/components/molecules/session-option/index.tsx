import type { Session } from "../../../sessions/session";

import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { signal, Text, View } from "nsh";

import { lookOf, nameProject } from "../../../sessions/state";
import { ProjectMark } from "../../atoms/project-mark";
import { sessionOptionClasses } from "./classes";

type SessionOptionProperties = {
	session: Session;

	/** Its host, while the search found the session by it. */
	host?: string;

	/** Its state in words. */
	state: string;

	/** Whether it waits for the person and is not the one in front of them. */
	waiting: boolean;
};

/**
 * What the row of a session holds in the command center, in one line: its project's mark, its title and its state. A
 * tooltip shows its names in full when one is cut.
 */
export function SessionOption(properties: SessionOptionProperties) {
	const cutTitle = signal(false);
	const cutProject = signal(false);
	const cutHost = signal(false);
	const project = () => nameProject(properties.session.project);
	const place = () => [project(), properties.host].filter(Boolean).join(" · ");
	const classes = () => sessionOptionClasses();

	return (
		<View
			class={classes().base()}
			tooltip={
				<Tooltip
					align="start"
					label={`${properties.session.title}\n${place()}`}
					disabled={!cutTitle() && !cutProject() && !cutHost()}
					class={classes().whole()}
				/>
			}
		>
			<ProjectMark project={lookOf(properties.session)} />
			<View class={classes().name()}>
				<SingleLine
					text={properties.session.title}
					class={classes().title()}
					onCutChange={(isCut) => cutTitle.set(isCut)}
				/>
				<View class={classes().place()}>
					<SingleLine text={project()} class={classes().placeName()} onCutChange={(isCut) => cutProject.set(isCut)} />
					<If when={properties.host}>
						{(host) => (
							<SingleLine
								text={`· ${host()}`}
								class={classes().placeName()}
								onCutChange={(isCut) => cutHost.set(isCut)}
							/>
						)}
					</If>
				</View>
			</View>
			<If when={properties.waiting}>
				<View class={classes().mark()} />
			</If>
			<Text class={classes().state()}>{properties.state}</Text>
		</View>
	);
}
