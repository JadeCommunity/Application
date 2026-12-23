import type { Session } from "../../../sessions/session";

import { Text, View } from "nsh";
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

export function SessionRow(properties: SessionRowProperties) {
	const classes = () => sessionRowClasses();

	return (
		<Button selected={properties.selected} class={classes().base()} onPress={properties.onPress}>
			<View class={classes().heading()}>
				<ProjectMark project={properties.session.project} />
				<Text class={classes().project()}>{properties.session.project}</Text>
				<If when={properties.session.state === "waiting"}>
					<View class={classes().waiting()} accessibilityLabel={t("sessionRow.waiting")} />
				</If>
				<If when={properties.session.state === "working"}>
					<View accessibilityLabel={t("sessionRow.working")} class={classes().working()} />
				</If>
				<If when={properties.session.state === "settled"}>
					<Text class={classes().age()}>{formatAge(properties.session.ageMinutes)}</Text>
				</If>
			</View>
			<Text class={classes().title()}>{properties.session.title}</Text>
			<View class={classes().details()}>
				<Text class={classes().host()}>{properties.session.host}</Text>
				<If when={properties.session.linesAdded + properties.session.linesRemoved > 0}>
					<Text class={classes().added()}>{`+${formatCount(properties.session.linesAdded)}`}</Text>
					<Text class={classes().removed()}>{`−${formatCount(properties.session.linesRemoved)}`}</Text>
				</If>
				<AgentMark agent={properties.session.agent} />
			</View>
		</Button>
	);
}
