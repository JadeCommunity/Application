import type { FromSession } from "../../../sessions/from-session";
import type { ViewRef, ViewStyle } from "nsh";

import { Button } from "@jade/components/button";
import { Icon } from "@jade/components/icon";
import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { messageSquareReplyIcon } from "@jade/icons";
import { signal, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { t } from "nsh/i18n";

import { OpeningArrow } from "../../atoms/opening-arrow";
import { OtherSessionsContext } from "../../other-sessions";
import { FormattedText } from "../formatted-text";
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
	let line: ViewRef | undefined;

	const others = OtherSessionsContext();
	const isCut = signal(false);
	const classes = () => reportLineClasses();
	const session = () => others.find(properties.sender.session);
	const title = () => t("started.report", { title: session()?.title ?? t("started.gone") });
	const tooltip = <Tooltip label={title()} align="start" disabled={!isCut()} class={classes().whole()} />;

	return (
		<View testID="report" class={classes().base()} style={properties.style}>
			<BaseButton
				ref={(element) => (line = element)}
				expanded={properties.isOpen}
				accessibilityLabel={title()}
				tooltip={tooltip}
				class={classes().line()}
				onFocusIn={() => {
					if (line) properties.onReach(line);
				}}
				onPress={() => properties.onOpenChange(!properties.isOpen)}
			>
				<Icon glyph={messageSquareReplyIcon} size={14} class={classes().icon()} />
				<SingleLine text={title()} class={classes().title()} onCutChange={(cut) => isCut.set(cut)} />
				<OpeningArrow isOpen={properties.isOpen} />
			</BaseButton>
			<If when={properties.isOpen}>
				<View class={classes().details()}>
					<If when={properties.note !== ""}>
						<View selectable>
							<Text class={classes().note()}>{properties.note}</Text>
						</View>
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
