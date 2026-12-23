import type { Session } from "./sessions/session";

import { NoSession } from "./components/atoms/no-session";
import { SessionPath } from "./components/molecules/session-path";
import { Conversation } from "./components/organisms/conversation";
import { SessionList } from "./components/organisms/session-list";
import { Shell } from "./components/templates/shell";
import { createNavigation } from "./navigation/state";
import { createDrafts } from "./sessions/drafts";
import { createSessions } from "./sessions/state";

type ApplicationProperties = {
	/** The name of the profile that the sessions belong to. */
	profile: string;

	/** The sessions at the start. */
	sessions: Session[];
};

/** The sessions, listed in the sidebar of the shell, and the open one in its panel. */
export function Application(properties: ApplicationProperties) {
	const sessions = createSessions(properties.sessions);
	const drafts = createDrafts();
	const navigation = createNavigation();
	const session = () => sessions.find(navigation.session());

	// A desktop has room for a session beside the list, so it starts with the first one open.
	const [first] = sessions.found();

	if (first) navigation.openSession(first.identifier);

	return (
		<Shell
			sidebarOpen={navigation.sidebarOpen()}
			onSidebarOpenChange={navigation.setSidebarOpen}
			sidebarTitle={properties.profile}
			sidebar={
				<SessionList
					sessions={sessions.found()}
					selected={navigation.session()}
					search={sessions.search()}
					onSearch={(text) => sessions.search.set(text)}
					onSelect={navigation.openSession}
				/>
			}
			panelTitle={<If when={session()}>{(open) => <SessionPath session={open()} />}</If>}
			panel={
				<If when={session()} else={<NoSession />}>
					{(open) => (
						// Each session has its own composer, so that neither the focus nor a key on its way reaches the next one.
						<Each of={[open()]} key={(shown) => shown.identifier}>
							{(shown) => (
								<Conversation
									session={shown()}
									draft={drafts.read(shown().identifier)}
									onDraftChange={(text) => drafts.write(shown().identifier, text)}
									onSend={(text) => {
										sessions.send(shown().identifier, text);
										drafts.write(shown().identifier, "");
									}}
								/>
							)}
						</Each>
					)}
				</If>
			}
		/>
	);
}
