import type { Session } from "../../../sessions/session";

import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { signal, Text, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { formatAge, formatCount } from "../../../sessions/format";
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

	return (
		<Button
			selected={properties.selected}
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
				<If when={properties.session.state === "settled"}>
					<Text class={classes().age()}>{formatAge(properties.session.ageMinutes)}</Text>
				</If>
				<If when={properties.session.state === "waiting"}>
					<View class={classes().waiting()} accessibilityLabel={t("sessionRow.waiting")} />
				</If>
				<If when={properties.session.state === "working"}>
					<View testID="workingMark" accessibilityLabel={t("sessionRow.working")} class={classes().working()} />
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
