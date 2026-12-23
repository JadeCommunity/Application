import { SessionPanel } from "./components/organisms/session-panel";
import { Sidebar } from "./components/organisms/sidebar";
import { Shell } from "./components/templates/shell";
import { sessions as fixtures, profile } from "./sessions/fixtures";
import { createSessions } from "./sessions/state";

/** The sessions, listed in the sidebar of the shell and open in its panel. */
export function Application() {
	const sessions = createSessions(fixtures);

	return (
		<Shell
			sidebar={(sidebar) => (
				<Sidebar
					profile={profile}
					sessions={sessions.found()}
					selected={sessions.open().identifier}
					search={sessions.search()}
					onSearch={(text) => sessions.search.set(text)}
					onSelect={sessions.select}
					onHide={sidebar.hide}
				/>
			)}
			panel={(sidebar) => (
				<SessionPanel
					session={sessions.open()}
					sidebarHidden={sidebar.hidden()}
					sidebarFadeMilliseconds={sidebar.fadeMilliseconds()}
					onShowSidebar={sidebar.show}
					onSend={sessions.send}
				/>
			)}
		/>
	);
}
