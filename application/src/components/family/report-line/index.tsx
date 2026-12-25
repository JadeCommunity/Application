import type { ViewRef, ViewStyle } from "nsh";

import { Button } from "@jade/components/button";
import { Icon } from "@jade/components/icon";
import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { messageSquareReplyIcon } from "@jade/icons";
import { signal, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { t } from "nsh/i18n";

import { OpeningArrow } from "../../atoms/opening-arrow";
import { FormattedText } from "../../molecules/formatted-text";
import { FamilyToolsContext } from "../context";
import { reportLineClasses } from "./classes";

/** What the identifier of a message starts with that another session wrote: a report, or a brief. */
const REPORT = "report/";
const BRIEF = "brief/";

/** The identifiers of both. The number tells the reports of a session apart. */
export const reportMessage = (session: string, number: number) => `${REPORT}${session}/${number}`;
export const briefMessage = (session: string) => `${BRIEF}${session}`;

/** The session that a report came from, by the key of its row or by its message. */
export function reporterOf(key: string): string | undefined {
	return key.includes(REPORT) ? key.slice(key.indexOf(REPORT) + REPORT.length).split("/", 1)[0] : undefined;
}

export function isBrief(key: string): boolean {
	return key.includes(BRIEF);
}

type ReportLineProperties = {
	/** The session that reported. */
	session: string;

	/** A line of the host about the report, and under it the report itself. */
	text: string;

	style?: ViewStyle;

	/** The keyboard came to the line, or to something in the report. */
	onReach: (view: ViewRef) => void;
};

/** What a session reported to the one that started it, on one line that opens. It is no message of the person. */
export function ReportLine(properties: ReportLineProperties) {
	let line: ViewRef | undefined;

	const familyTools = FamilyToolsContext();
	const isOpen = signal(false);
	const isCut = signal(false);
	const classes = () => reportLineClasses();
	const title = () => properties.text.split("\n", 1)[0].trim();
	const report = () => properties.text.slice(properties.text.indexOf("\n")).trim();

	return (
		<View testID="report" class={classes().base()} style={properties.style}>
			<BaseButton
				ref={(element) => (line = element)}
				expanded={isOpen()}
				accessibilityLabel={title()}
				tooltip={<Tooltip label={title()} align="start" disabled={!isCut()} class={classes().whole()} />}
				class={classes().line()}
				onFocusIn={() => {
					if (line) properties.onReach(line);
				}}
				onPress={() => isOpen.set(!isOpen())}
			>
				<Icon glyph={messageSquareReplyIcon} size={14} class={classes().icon()} />
				<SingleLine text={title()} class={classes().title()} onCutChange={(cut) => isCut.set(cut)} />
				<OpeningArrow isOpen={isOpen()} />
			</BaseButton>
			<If when={isOpen()}>
				<View class={classes().details()}>
					<FormattedText text={report()} class={classes().text()} onReach={properties.onReach} />
					<If when={familyTools.find(properties.session)}>
						<Button
							label={t("family.openReport")}
							class={classes().open()}
							onPress={() => familyTools.open(properties.session)}
						/>
					</If>
				</View>
			</If>
		</View>
	);
}
