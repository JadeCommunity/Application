import type { AgentRefresh } from "../../../sessions/choices";
import type { AgentName } from "../../../sessions/session";
import type { CurrentTurn } from "jade-client";

import { Icon } from "@jade/components/icon";
import { createScrollExtent } from "@jade/components/scroll-extent";
import { circleStopIcon, triangleAlertIcon } from "@jade/icons";
import { announce, computed, effect, Scroll, Text, untracked, View } from "nsh";
import { TextView } from "nsh/base";
import { t } from "nsh/i18n";

import { isOneOf } from "../../../host/known";
import { nameAgent } from "../../../sessions/agents";
import { besideLine } from "../../text-size";
import { RefreshAgents } from "../refresh-agents";
import { turnStatusClasses } from "./classes";
import { TOLD_REASONS } from "./reasons";

type TurnStatusProperties = {
	turn: CurrentTurn;
	agent: AgentName;

	/** The session settles when the turn ends. */
	settlesAfterTurn: boolean;

	/** Whether a card over the composer shows what the agent asks, which says that it waits. */
	asks: boolean;

	/** Whether the last thing in the transcript says already that the agent works, as the line of a run does. */
	isTold: boolean;

	/** Stands under a failure, because what the person has to do on the host often ends with it. */
	refresh: AgentRefresh;
};

type Status =
	| { kind: "working" | "waiting"; text: string }
	| { kind: "stopped"; text: string }
	| { kind: "failed"; text: string; log: string };

/** What a turn does now, or why it ended before its answer. A turn that ended well has none. */
function readStatus({ state, stopReason, error }: CurrentTurn, agent: string): Status | undefined {
	if (state === "running") return { kind: "working", text: t("turn.working", { agent }) };

	if (state === "waitingForAnswer") return { kind: "waiting", text: t("turn.waiting", { agent }) };

	// The words of the host, or of the plugin of the agent, say what to do.
	if (error) return { kind: "failed", text: error.message, log: (error.standardError ?? []).join("\n").trim() };

	return isOneOf(TOLD_REASONS, stopReason) ? { kind: "stopped", text: t(`turn.${stopReason}`, { agent }) } : undefined;
}

/**
 * What the agent does now, under the last message: that it works, that it waits for the person, or why it stopped and what
 * to do. Screen readers hear each change, and that a turn ended.
 */
export function TurnStatus(properties: TurnStatusProperties) {
	const classes = () => turnStatusClasses();
	const agent = () => nameAgent(properties.agent);
	const status = computed(() => {
		const read = readStatus(properties.turn, agent());

		if (read?.kind === "waiting" && properties.asks) return undefined;

		if (read?.kind !== "working") return read;

		if (properties.settlesAfterTurn) return { ...read, text: t("turn.workingThenSettles", { agent: agent() }) };

		return properties.isTold ? undefined : read;
	});
	const failure = () => {
		const shown = status();

		return shown?.kind === "failed" ? shown : undefined;
	};

	let told = untracked(() => properties.turn.state);

	effect(() => {
		const { state } = properties.turn;

		if (state === told) return;

		told = state;

		// What the agent asks is announced with its card.
		if (state === "waitingForAnswer") return;

		untracked(() => {
			const read = status() ?? readStatus(properties.turn, agent());

			announce(read?.text.replaceAll("`", "") ?? t("turn.ended", { agent: agent() }));
		});
	});

	return (
		<If when={status()}>
			{(shown) => (
				<View testID="turnStatus" class={classes().base()}>
					<View class={classes().line()}>
						<View class={classes().mark()} style={besideLine(20)}>
							<If when={shown().kind === "working"}>
								<View testID="workingMark" class={classes().working()} />
							</If>
							<If when={shown().kind === "waiting"}>
								<View class={classes().waiting()} />
							</If>
							<If when={shown().kind === "stopped"}>
								<Icon glyph={circleStopIcon} size={14} class={classes().stopped()} />
							</If>
							<If when={shown().kind === "failed"}>
								<Icon glyph={triangleAlertIcon} size={14} class={classes().failed()} />
							</If>
						</View>
						<If
							when={failure()}
							else={
								<View selectable class={classes().texts()}>
									<Text class={classes().text()}>{shown().text}</Text>
								</View>
							}
						>
							{(failed) => (
								// Plugins write the commands for the person as code.
								<TextView
									markdown={failed().text}
									selectable
									class={classes().error()}
									classes={{ code: classes().code() }}
								/>
							)}
						</If>
					</View>
					<If when={failure()}>
						<RefreshAgents refresh={properties.refresh} class={classes().refresh()} />
					</If>
					<If when={failure()?.log}>
						{(log) => (
							<View selectable class={classes().log()}>
								<Log text={log()} />
							</View>
						)}
					</If>
				</View>
			)}
		</If>
	);
}

type LogProperties = { text: string };

/** What a failed agent wrote last, which scrolls once it is longer than its box. */
function Log(properties: LogProperties) {
	const classes = () => turnStatusClasses();
	const extent = createScrollExtent("vertical");

	return (
		<Scroll scrollable={extent.scrollable()} onLayout={({ bounds }) => extent.setViewport(bounds.size)}>
			<View class={classes().logContent()} onLayout={({ bounds }) => extent.setContent(bounds.size)}>
				<Text class={classes().logText()}>{properties.text}</Text>
			</View>
		</Scroll>
	);
}
