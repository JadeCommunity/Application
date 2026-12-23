import type { Session, UnstartedSession } from "../../../sessions/session";
import type { ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { pencilIcon } from "@jade/icons";
import { computed, signal, Text, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { describeAge, formatAge, formatCount } from "../../../sessions/format";
import { AGENT_NAMES } from "../../../sessions/session";
import { AgentMark } from "../../atoms/agent-mark";
import { ProjectMark } from "../../atoms/project-mark";
import { sessionRowClasses } from "./classes";

type SessionRowProperties = {
	/** One that has not started has no state, no age and no lines yet. */
	session: Session | UnstartedSession;

	selected: boolean;

	/** Whether the person wrote a text for it and did not send it. The row of the open session leaves the mark out. */
	hasDraft: boolean;

	/** Takes the element of the row, such as to bring it in sight. */
	ref?: (element: ViewRef) => void;

	onPress: () => void;
};

/** A session in the list. A tooltip shows its names in full when one is cut, and says what the mark of a draft is. */
export function SessionRow(properties: SessionRowProperties) {
	const cutProject = signal(false);
	const cutTitle = signal(false);
	const cutHost = signal(false);
	const classes = () => sessionRowClasses({ selected: properties.selected });

	const showsDraft = computed(() => properties.hasDraft && !properties.selected);

	const started = () => {
		const { session } = properties;

		return session.state === undefined ? undefined : session;
	};

	// A turn that runs changes the session all the time, so its age says nothing.
	const aged = () => (started()?.state === "working" ? undefined : started());

	const states = () => {
		const session = started();
		const names: string[] = [];

		if (session) {
			const state = t(`sessionRow.${session.state}`);

			names.push(aged() ? t("sessionRow.since", { state, age: describeAge(session.ageMinutes) }) : state);
		}

		if (showsDraft()) names.push(t("sessionRow.draft"));

		return names;
	};

	const label = () => {
		const { title, project, agent, host } = properties.session;
		let name = title;

		for (const state of states()) name = t("sessionRow.withState", { name, state });

		return t("sessionRow.label", { name, project, agent: AGENT_NAMES[agent], host });
	};

	const lines = () => ({ added: started()?.linesAdded ?? 0, removed: started()?.linesRemoved ?? 0 });

	const changes = () => {
		const { added, removed } = lines();

		if (added + removed === 0) return undefined;

		return t("sessionRow.changes", { added: formatCount(added), removed: formatCount(removed) });
	};

	const hint = () => {
		const { title, project, host } = properties.session;
		const hints: string[] = [];

		if (cutProject() || cutTitle() || cutHost()) hints.push(title, `${project} · ${host}`);

		if (showsDraft()) hints.push(t("sessionRow.draft"));

		return hints.join("\n");
	};

	return (
		<Button
			ref={properties.ref}
			selected={properties.selected}
			accessibilityLabel={label()}
			accessibilityDescription={changes()}
			tooltip={
				<Tooltip
					// Under the row it would cover the next one.
					placement="right"
					label={hint()}
					disabled={hint() === ""}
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
				<If when={showsDraft()}>
					<Icon glyph={pencilIcon} size={12} class={classes().draft()} />
				</If>
				<If when={aged()}>{(session) => <Text class={classes().age()}>{formatAge(session().ageMinutes)}</Text>}</If>
				<If when={properties.session.state === "waiting"}>
					<View testID="waitingRing" class={classes().waitingRing()}>
						<View testID="waitingMark" class={classes().waiting()} />
					</View>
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
				<If when={lines().added > 0}>
					<Text class={classes().added()}>{`+${formatCount(lines().added)}`}</Text>
				</If>
				<If when={lines().removed > 0}>
					<Text class={classes().removed()}>{`−${formatCount(lines().removed)}`}</Text>
				</If>
				<AgentMark agent={properties.session.agent} />
			</View>
		</Button>
	);
}
