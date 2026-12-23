import { SessionPath } from "./components/molecules/session-path";
import { Conversation } from "./components/organisms/conversation";
import { SessionList } from "./components/organisms/session-list";
import { Shell } from "./components/templates/shell";
import { sessions as fixtures, profile } from "./sessions/fixtures";
import { createSessions } from "./sessions/state";

/** The sessions, listed in the sidebar of the shell and open in its panel. */
export function Application() {
	const sessions = createSessions(fixtures);

	return (
		<Shell
			sidebarTitle={profile}
			sidebar={
				<SessionList
					sessions={sessions.found()}
					selected={sessions.open().identifier}
					search={sessions.search()}
					onSearch={(text) => sessions.search.set(text)}
					onSelect={sessions.select}
				/>
			}
			panelTitle={<SessionPath session={sessions.open()} />}
			panel={<Conversation session={sessions.open()} onSend={sessions.send} />}
		/>
	);
}
