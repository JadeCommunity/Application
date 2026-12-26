import type { HostState } from "jade-client";

import { SegmentedList, SegmentedListItem } from "@jade/components/segmented-list";
import { View } from "nsh";

import { explainHost } from "../../../host/texts";
import { SystemButton } from "../../atoms/system-button";
import { EmptyState } from "../empty-state";
import { hostActions, hostState } from "../empty-state/host";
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
	const classes = () => hostStatusClasses();
	const texts = () => explainHost(properties.state);
	const actions = () => hostActions(properties.state, properties);

	const buttons = () => (
		<If when={actions().length > 0}>
			<View class={classes().buttons()}>
				<Each of={actions()} key={(action) => action.name}>
					{(action) => (
						<SystemButton
							testID={action().name}
							tone={action().name === "tryHostAgain" ? "prominent" : "quiet"}
							label={action().label}
							title={action().label}
							symbol={action().symbol}
							glyph={action().glyph}
							onPress={() => action().run()}
						/>
					)}
				</Each>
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
			<EmptyState {...hostState(properties.state, properties)} place="page" testID="hostStatus" />
		</If>
	);
}
