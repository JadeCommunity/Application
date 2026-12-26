import type { FromSession } from "../../../sessions/from-session";
import type { ViewRef, ViewStyle } from "nsh";

import { Button } from "@jade/components/button";
import { Icon } from "@jade/components/icon";
import { SingleLine } from "@jade/components/single-line";
import { messageSquareReplyIcon } from "@jade/icons";
import { signal, Text, View } from "nsh";
import { t } from "nsh/i18n";

import { isOneOf } from "../../../host/known";
import { nameAgent } from "../../../sessions/agents";
import { formatCost, formatDuration } from "../../../sessions/format";
import { OtherSessionsContext } from "../../other-sessions";
import { FormattedText } from "../formatted-text";
import { OpeningLine } from "../opening-line";
import { TOLD_REASONS } from "../turn-status/reasons";
import { reportLineClasses } from "./classes";

type ReportLineProperties = FromSession & {
	isOpen: boolean;
	onOpenChange: (isOpen: boolean) => void;

	style?: ViewStyle;

	/** The keyboard came to the line, or to something in the report. */
	onReach: (view: ViewRef) => void;
};

/** What a session reported to the one that started it, on one line that opens. */
export function ReportLine(properties: ReportLineProperties) {
	const others = OtherSessionsContext();
	const isCut = signal(false);
	const classes = () => reportLineClasses({ hasFailed: turn()?.stopReason === undefined });
	const session = () => others.find(properties.sender.session);
	const title = () => t("started.report", { title: session()?.title ?? t("started.gone") });
	const turn = () => properties.sender.turn;

	/** That the turn did not finish, in a word or two. An older host says nothing about the turn. */
	const ending = () => {
		const ended = turn();

		if (!ended || ended.stopReason === "turnEnded") return undefined;

		if (ended.stopReason === "cancelled") return t("started.ended.stopped");

		return t(ended.stopReason === undefined ? "started.ended.failed" : "started.ended.unfinished");
	};

	/** The same in a sentence, once the line is open. The words of the host are in English, and for the agent. */
	const reason = () => {
		const ended = turn();

		if (!ended) return properties.note;

		if (ending() === undefined) return "";

		const agent = nameAgent(session()?.agent ?? "unknown");

		return isOneOf(TOLD_REASONS, ended.stopReason)
			? t(`turn.${ended.stopReason}`, { agent })
			: t("notifications.failed.other", { agent });
	};

	/** How long the work took, and what the session cost up to then. */
	const facts = () => {
		const { startedAt, endedAt, cost } = turn() ?? {};
		const duration =
			startedAt === undefined || endedAt === undefined ? [] : [formatDuration(Math.max(0, endedAt - startedAt))];

		return [...duration, ...(cost ? [formatCost(cost)] : [])];
	};

	return (
		<View testID="report" class={classes().base()} style={properties.style}>
			<OpeningLine
				label={[title(), ending(), ...facts()].filter((part) => part !== undefined).join(", ")}
				hint={isCut() ? title() : undefined}
				opens
				isOpen={properties.isOpen}
				onPress={() => properties.onOpenChange(!properties.isOpen)}
				onReach={properties.onReach}
			>
				<Icon glyph={messageSquareReplyIcon} size={14} class={classes().icon()} />
				<SingleLine text={title()} class={classes().title()} onCutChange={(cut) => isCut.set(cut)} />
				<View class={classes().room()} />
				<If when={ending()}>{(text) => <Text class={classes().ending()}>{text()}</Text>}</If>
				<If when={facts().length > 0}>
					<Text class={classes().facts()}>{facts().join(" · ")}</Text>
				</If>
			</OpeningLine>
			<If when={properties.isOpen}>
				<View class={classes().details()}>
					<If when={reason()}>
						{(text) => (
							<View selectable>
								<Text class={classes().note()}>{text()}</Text>
							</View>
						)}
					</If>
					<FormattedText text={properties.text} class={classes().text()} onReach={properties.onReach} />
					<If when={session()}>
						<Button
							label={t("started.open")}
							class={classes().open()}
							onPress={() => others.open(properties.sender.session)}
						/>
					</If>
				</View>
			</If>
		</View>
	);
}
