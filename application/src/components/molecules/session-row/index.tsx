import type { Session, Settling, UnstartedSession } from "../../../sessions/session";
import type { ViewRef } from "nsh";

import { Icon } from "@jade/components/icon";
import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { checkIcon, pencilIcon } from "@jade/icons";
import { computed, signal, Text, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { nameAgent } from "../../../sessions/agents";
import { describeAge, formatAge, formatCount } from "../../../sessions/format";
import { settlingName, settlingOf } from "../../../sessions/session";
import { nameProject } from "../../../sessions/state";
import { AgentMark } from "../../atoms/agent-mark";
import { ProjectMark } from "../../atoms/project-mark";
import { SETTLING_ICONS } from "../../settling-icons";
import { sessionRowClasses } from "./classes";

type SessionRowProperties = {
	/** One that has not started has no state, no age and no lines yet. */
	session: Session | UnstartedSession;

	selected: boolean;

	/** Whether the person wrote a text for it and did not send it. The row of the open session leaves the mark out. */
	hasDraft: boolean;

	/** Whether the session went to another group. The row says to which, and its button takes the session back. */
	left?: boolean;

	/** Whether Tab stops at the row, and at the button in it. */
	focusable: boolean;
	buttonFocusable?: boolean;

	/** Takes the element of the row, such as to bring it in sight, and that of its button. */
	ref?: (element: ViewRef) => void;
	buttonRef?: (element: ViewRef) => void;

	onPress: () => void;

	/** The person settles the session or brings it back. Without a function the row has no button. */
	onSettling?: (settling: Settling) => void;
};

/**
 * A session in the list. A tooltip shows its names in full when one is cut, and says what the mark of a draft is. The
 * button that settles the session, or brings it back, shows under the pointer and while the row has the keyboard, in the
 * place of the age. Screen readers have it as an action of the row.
 */
export function SessionRow(properties: SessionRowProperties) {
	const cutProject = signal(false);
	const cutTitle = signal(false);
	const cutHost = signal(false);

	const hasPointer = signal(false);
	const hasKeyboard = signal(false);

	const settling = () => (properties.onSettling ? settlingOf(properties.session) : undefined);
	const settlingLabel = () => (settling() ? t(`session.${settlingName(properties.session)}`) : undefined);
	const shownSettling = () => (properties.left || hasPointer() || hasKeyboard() ? settling() : undefined);
	const settle = () => {
		const name = settling();

		if (name) properties.onSettling?.(name);
	};

	const project = () => nameProject(properties.session.project);

	const classes = () =>
		sessionRowClasses({
			selected: properties.selected,
			withoutProject: properties.session.project === undefined,
			left: properties.left,
		});

	// Apart from the others, because a class of the row that changes as the pointer comes starts the wait for its tooltip
	// again.
	const underButton = () => sessionRowClasses({ left: properties.left, showsButton: shownSettling() !== undefined });

	const showsDraft = computed(() => properties.hasDraft && !properties.selected);

	const started = () => {
		const { session } = properties;

		return session.state === undefined ? undefined : session;
	};

	const settlesAfterTurn = () => started()?.settlesAfterTurn === true;
	const hasTurn = () => started()?.state === "working" || started()?.state === "waiting";

	// A turn that runs changes the session all the time, so its age says nothing.
	const aged = () => (started()?.state === "working" ? undefined : started());

	const states = () => {
		const session = started();
		const names: string[] = [];

		if (session) {
			const state = t(`sessionRow.${session.state}`);

			names.push(aged() ? t("sessionRow.since", { state, age: describeAge(session.ageMinutes) }) : state);
		}

		if (settlesAfterTurn()) names.push(t("sessionRow.settlesAfterTurn"));

		if (showsDraft()) names.push(t("sessionRow.draft"));

		return names;
	};

	const label = () => {
		const { title, agent, host } = properties.session;
		let name = title;

		for (const state of states()) name = t("sessionRow.withState", { name, state });

		return t("sessionRow.label", { name, project: project(), agent: nameAgent(agent), host });
	};

	const lines = () => ({ added: started()?.linesAdded ?? 0, removed: started()?.linesRemoved ?? 0 });

	const changes = () => {
		const { added, removed } = lines();

		if (added + removed === 0) return undefined;

		return t("sessionRow.changes", { added: formatCount(added), removed: formatCount(removed) });
	};

	const hint = () => {
		const { title, host } = properties.session;
		const hints: string[] = [];

		if (cutProject() || cutTitle() || cutHost()) hints.push(title, `${project()} · ${host}`);

		if (settlesAfterTurn()) hints.push(t("sessionRow.settlesAfterTurn"));

		if (showsDraft()) hints.push(t("sessionRow.draft"));

		return hints.join("\n");
	};

	const age = () => {
		const session = aged();

		if (!session) return undefined;

		return properties.left ? t(`sessionRow.${session.state}`) : formatAge(session.ageMinutes);
	};

	return (
		<View
			class={classes().base()}
			onFocusIn={() => hasKeyboard.set(true)}
			onFocusOut={() => hasKeyboard.set(false)}
			onMouseEnter={() => hasPointer.set(true)}
			onMouseLeave={() => hasPointer.set(false)}
		>
			<Button
				ref={properties.ref}
				selected={properties.selected}
				focusable={properties.focusable}
				accessibilityLabel={label()}
				accessibilityDescription={changes()}
				accessibilityActions={settling() && [{ name: "settling", label: settlingLabel() }]}
				tooltip={
					<Tooltip
						// Under the row it would cover the next one.
						placement="right"
						label={hint()}
						disabled={hint() === ""}
						class={classes().whole()}
					/>
				}
				class={classes().session()}
				onPress={properties.onPress}
				onAccessibilityAction={settle}
			>
				<View class={classes().heading()}>
					<ProjectMark project={properties.session.project} />
					<SingleLine text={project()} class={classes().project()} onCutChange={(isCut) => cutProject.set(isCut)} />
					<If when={showsDraft()}>
						<Icon glyph={pencilIcon} size={12} class={classes().draft()} />
					</If>
					<If when={age()}>{(text) => <Text class={underButton().age()}>{text()}</Text>}</If>
					<If when={hasTurn()}>
						<View class={underButton().marks()}>
							<If when={settlesAfterTurn()}>
								<View testID="settlingMark">
									<Icon glyph={checkIcon} size={12} class={classes().settling()} />
								</View>
							</If>
							<If when={properties.session.state === "waiting"}>
								<View testID="waitingRing" class={classes().waitingRing()}>
									<View testID="waitingMark" class={classes().waiting()} />
								</View>
							</If>
							<If when={properties.session.state === "working"}>
								<View testID="workingMark" class={classes().working()} />
							</If>
						</View>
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
			<If when={shownSettling()}>
				{() => (
					<Button
						ref={properties.buttonRef}
						focusable={properties.buttonFocusable}
						accessibilityLabel={settlingLabel()}
						tooltip={<Tooltip placement="right" label={settlingLabel() ?? ""} />}
						class={classes().button()}
						onPress={settle}
					>
						<Icon glyph={SETTLING_ICONS[settlingName(properties.session)]} size={14} />
					</Button>
				)}
			</If>
		</View>
	);
}
