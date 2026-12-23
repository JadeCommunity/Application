import type { Session } from "../../../sessions/session";

import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { signal, Text, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { describeAge, formatAge, formatCount } from "../../../sessions/format";
import { AGENT_NAMES } from "../../../sessions/session";
import { AgentMark } from "../../atoms/agent-mark";
import { ProjectMark } from "../../atoms/project-mark";
import { sessionRowClasses } from "./classes";

type SessionRowProperties = {
	session: Session;
	selected: boolean;
	onPress: () => void;
};

/** A session in the list. A tooltip shows its names in full when one is cut. */
export function SessionRow(properties: SessionRowProperties) {
	const cutProject = signal(false);
	const cutTitle = signal(false);
	const cutHost = signal(false);
	const classes = () => sessionRowClasses();

	// A turn that runs changes the session all the time, so its age says nothing.
	const showsAge = () => properties.session.state !== "working";

	const state = () => {
		const name = t(`sessionRow.${properties.session.state}`);

		return showsAge() ? t("sessionRow.since", { state: name, age: describeAge(properties.session.ageMinutes) }) : name;
	};

	const label = () => {
		const { title, project, agent, host } = properties.session;

		return t("sessionRow.label", { title, state: state(), project, agent: AGENT_NAMES[agent], host });
	};

	const changes = () => {
		const { linesAdded, linesRemoved } = properties.session;

		if (linesAdded + linesRemoved === 0) return undefined;

		return t("sessionRow.changes", { added: formatCount(linesAdded), removed: formatCount(linesRemoved) });
	};

	return (
		<Button
			selected={properties.selected}
			accessibilityLabel={label()}
			accessibilityDescription={changes()}
			tooltip={
				<Tooltip
					// Under the row it would cover the next one.
					placement="right"
					label={`${properties.session.title}\n${properties.session.project} · ${properties.session.host}`}
					disabled={!cutProject() && !cutTitle() && !cutHost()}
					class={classes().whole()}
				/>
			}
			class={classes().base()}
			onPress={properties.onPress}
		>
			<View class={classes().heading()}>
				<ProjectMark project={properties.session.project} />
				<SingleLine
					text={properties.session.project}
					class={classes().project()}
					onCutChange={(isCut) => cutProject.set(isCut)}
				/>
				<If when={showsAge()}>
					<Text class={classes().age()}>{formatAge(properties.session.ageMinutes)}</Text>
				</If>
				<If when={properties.session.state === "waiting"}>
					<View class={classes().waiting()} />
				</If>
				<If when={properties.session.state === "working"}>
					<View testID="workingMark" class={classes().working()} />
				</If>
			</View>
			<SingleLine
				text={properties.session.title}
				class={classes().title()}
				onCutChange={(isCut) => cutTitle.set(isCut)}
			/>
			<View class={classes().details()}>
				<SingleLine
					text={properties.session.host}
					class={classes().host()}
					onCutChange={(isCut) => cutHost.set(isCut)}
				/>
				<If when={properties.session.linesAdded > 0}>
					<Text class={classes().added()}>{`+${formatCount(properties.session.linesAdded)}`}</Text>
				</If>
				<If when={properties.session.linesRemoved > 0}>
					<Text class={classes().removed()}>{`−${formatCount(properties.session.linesRemoved)}`}</Text>
				</If>
				<AgentMark agent={properties.session.agent} />
			</View>
		</Button>
	);
}
