import type { FromSession } from "../../../sessions/from-session";
import type { ViewRef, ViewStyle } from "nsh";

import { SingleLine } from "@jade/components/single-line";
import { Tooltip } from "@jade/components/tooltip";
import { signal, View } from "nsh";
import { Button } from "nsh/base";
import { t } from "nsh/i18n";

import { OtherSessionsContext } from "../../other-sessions";
import { FormattedText } from "../formatted-text";
import { sessionMessageClasses } from "./classes";

type SessionMessageProperties = FromSession & {
	/** What of its look is computed as it runs, such as a motion. */
	style?: ViewStyle;

	/** The keyboard came to the line with its writer, or to a block of code or a table in it. */
	onReach: (view: ViewRef) => void;
};

/** What another session told this one: its brief, or a message during the work. A press on the writer opens that one. */
export function SessionMessage(properties: SessionMessageProperties) {
	let writer: ViewRef | undefined;

	const others = OtherSessionsContext();
	const isCut = signal(false);
	const classes = () => sessionMessageClasses();
	const session = () => others.find(properties.sender.session);

	const title = () => {
		const name = session()?.title ?? t("started.gone");

		return t(properties.sender.purpose === "brief" ? "started.brief" : "started.message", { title: name });
	};

	const tooltip = <Tooltip label={title()} align="end" disabled={!isCut()} class={classes().whole()} />;

	return (
		<View
			testID="sessionMessage"
			role="group"
			accessibilityLabel={title()}
			class={classes().base()}
			style={properties.style}
		>
			<Button
				ref={(element) => (writer = element)}
				disabled={session() === undefined}
				tooltip={tooltip}
				class={classes().writer()}
				onFocusIn={() => {
					if (writer) properties.onReach(writer);
				}}
				onPress={() => others.open(properties.sender.session)}
			>
				<SingleLine text={title()} class={classes().writerText()} onCutChange={(cut) => isCut.set(cut)} />
			</Button>
			<View class={classes().bubble()}>
				<FormattedText text={properties.text} class={classes().text()} onReach={properties.onReach} />
			</View>
		</View>
	);
}
