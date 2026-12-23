import type { Session } from "../../../sessions/session";

import { Text, View } from "nsh";

import { AgentMark } from "../../atoms/agent-mark";
import { ProjectMark } from "../../atoms/project-mark";
import { classes } from "./classes";

type SessionRowProperties = {
	session: Session;
	selected: boolean;
	onPress: () => void;
};

const styles = classes();

export function SessionRow(properties: SessionRowProperties) {
	return (
		<View
			role="button"
			accessibilityState={{ selected: properties.selected }}
			class={styles.row({ selected: properties.selected })}
			onPress={properties.onPress}
		>
			<View class={styles.heading()}>
				<ProjectMark project={properties.session.project} />
				<Text class={styles.project()}>{properties.session.project}</Text>
				<If when={properties.session.state === "waiting"}>
					<View class={styles.waiting()} accessibilityLabel="Waiting for you" />
				</If>
				<If when={properties.session.state === "working"}>
					<View accessibilityLabel="Working" class={styles.working()} />
				</If>
				<If when={properties.session.state === "settled"}>
					<Text class={styles.age()}>{properties.session.age}</Text>
				</If>
			</View>
			<Text class={styles.title()}>{properties.session.title}</Text>
			<View class={styles.details()}>
				<Text class={styles.host()}>{properties.session.host}</Text>
				<If when={properties.session.linesAdded + properties.session.linesRemoved > 0}>
					<Text class={styles.added()}>{`+${properties.session.linesAdded}`}</Text>
					<Text class={styles.removed()}>{`−${properties.session.linesRemoved}`}</Text>
				</If>
				<AgentMark agent={properties.session.agent} />
			</View>
		</View>
	);
}
