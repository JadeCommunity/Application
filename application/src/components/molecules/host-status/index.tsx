import type { HostState } from "jade-client";

import { Icon } from "@jade/components/icon";
import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { fileTextIcon, laptopIcon, rotateCwIcon } from "@jade/icons";
import { Text, View } from "nsh";
import { t } from "nsh/i18n";

import { explainHost } from "../../../host/texts";
import { SystemButton } from "../../atoms/system-button";
import { EmptyState } from "../empty-state";
import { hostState } from "../empty-state/host";
import { emptyVariant } from "../empty-state/variant";
import { hostStatusClasses } from "./classes";

type HostStatusProperties = {
	/** What there is to tell of the host. */
	state: HostState;

	/** No session is in the list, so that the page has nothing else to show. */
	isAlone: boolean;

	/** The application looks for the host again. */
	trying: boolean;

	onTryAgain: () => void;
	onOpenLog: () => void;
};

/**
 * What the list of a phone says of its host, over the sessions or in their place. The notices of the conversation are on
 * another page there, and a person who starts at the list would not see them.
 */
export function HostStatus(properties: HostStatusProperties) {
	const classes = () => hostStatusClasses({ isAlone: properties.isAlone });
	const texts = () => explainHost(properties.state);
	const canTryAgain = () => ["notStarted", "versionNotSupported"].includes(properties.state.kind);
	const hasLog = () => "logFile" in properties.state && Boolean(properties.state.logFile);

	const buttons = () => (
		<If when={canTryAgain() || hasLog()}>
			<View class={classes().buttons()}>
				<If when={canTryAgain()}>
					<SystemButton
						testID="tryHostAgain"
						tone="prominent"
						label={t(properties.trying ? "host.trying" : "host.tryAgain")}
						title={t(properties.trying ? "host.trying" : "host.tryAgain")}
						symbol="arrow.clockwise"
						glyph={rotateCwIcon}
						onPress={properties.onTryAgain}
					/>
				</If>
				<If when={hasLog()}>
					<SystemButton
						testID="openHostLog"
						tone="quiet"
						label={t("host.openLog")}
						title={t("host.openLog")}
						symbol="doc.text"
						glyph={fileTextIcon}
						onPress={properties.onOpenLog}
					/>
				</If>
			</View>
		</If>
	);

	return (
		<If
			when={properties.isAlone}
			else={
				<View testID="hostStatus" accessibilityLiveRegion="polite" class={classes().row()}>
					<SegmentedList>
						<SegmentedListItem
							title={texts().title}
							detail={texts().reason || undefined}
							leading={<View class={classes().dot()} />}
						>
							{buttons()}
						</SegmentedListItem>
					</SegmentedList>
				</View>
			}
		>
			<If
				when={emptyVariant() === "today"}
				else={<EmptyState {...hostState(properties.state, properties)} place="list" />}
			>
				<View testID="hostStatus" class={classes().alone()}>
					<Icon glyph={laptopIcon} size={40} class={classes().icon()} />
					<View class={classes().texts()}>
						<Text role="header" accessibilityLevel={2} class={classes().title()}>
							{texts().title}
						</Text>
						<If when={texts().reason}>{(reason) => <Text class={classes().reason()}>{reason()}</Text>}</If>
					</View>
					{buttons()}
				</View>
			</If>
		</If>
	);
}
