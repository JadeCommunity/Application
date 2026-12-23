import type { Session, SessionState } from "../../../sessions/session";

import { IconButton } from "@jade/components/icon-button";
import { SearchField } from "@jade/components/search-field";
import { panelLeftIcon, plusIcon, settings2Icon } from "@jade/icons";
import { Scroll, Text, View } from "nsh";
import { TitleBar } from "nsh/base";

import { SessionRow } from "../../molecules/session-row";
import { sidebarClasses } from "./classes";

type SidebarProperties = {
	/** The name of the profile whose sessions the sidebar lists. */
	profile: string;

	sessions: Session[];
	selected: string;
	search: string;
	onSearch: (text: string) => void;
	onSelect: (identifier: string) => void;
	onHide: () => void;
};

const GROUPS: { state: SessionState; label: string }[] = [
	{ state: "waiting", label: "Waiting for you" },
	{ state: "working", label: "Working" },
	{ state: "settled", label: "Settled" },
];

export function Sidebar(properties: SidebarProperties) {
	const classes = () => sidebarClasses();
	const groups = () =>
		GROUPS.flatMap((group) => {
			const sessions = properties.sessions.filter((session) => session.state === group.state);

			return sessions.length === 0 ? [] : [{ ...group, sessions }];
		});

	return (
		<View class={classes().base()}>
			<TitleBar class={classes().titleBar()}>
				<Text class={classes().profile()}>{properties.profile}</Text>
				<IconButton
					icon={panelLeftIcon}
					label="Hide the sidebar"
					class={classes().hide()}
					onPress={properties.onHide}
				/>
			</TitleBar>
			<View class={classes().tools()}>
				<SearchField
					value={properties.search}
					label="Search sessions"
					placeholder="Search"
					class={classes().search()}
					onChange={properties.onSearch}
				/>
				<IconButton icon={plusIcon} label="New session" onPress={() => {}} />
			</View>
			<Scroll class={classes().sessions()} contentClass={classes().sessionsContent()}>
				<Each of={groups()} key={(group) => group.state}>
					{(group) => (
						<View class={classes().group()}>
							<Text class={classes().groupLabel()}>{group().label}</Text>
							<Each of={group().sessions} key={(session) => session.identifier}>
								{(session) => (
									<SessionRow
										session={session()}
										selected={session().identifier === properties.selected}
										onPress={() => properties.onSelect(session().identifier)}
									/>
								)}
							</Each>
						</View>
					)}
				</Each>
				<If when={groups().length === 0}>
					<Text class={classes().empty()}>No session has that name.</Text>
				</If>
			</Scroll>
			<View class={classes().footer()}>
				<IconButton icon={settings2Icon} label="Settings" onPress={() => {}} />
			</View>
		</View>
	);
}
