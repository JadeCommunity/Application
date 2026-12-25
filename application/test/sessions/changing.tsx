import "@jade/icons/lucide.woff2";

import { host, mount, signal } from "nsh";
import { Window } from "nsh/desktop";

import { SessionList } from "../../src/components/organisms/session-list";
import { sessions as data } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";
import { createSessions } from "../../src/sessions/state";

const samples = createSamples(data);
const sessions = createSessions(samples);
const selected = signal("runner");
const settledOpen = signal(false);

// The test ends a turn in the running window, in the place of a host.
host.on<string>("endTurn", samples.endTurn);

mount(() => (
	<Window id="main" title="Jade">
		<SessionList
			sessions={sessions.found()}
			loaded
			selected={selected()}
			hasDraft={() => false}
			drafts={[]}
			isStarting={() => false}
			onSelectDraft={() => {}}
			onDeleteDraft={() => {}}
			onRestoreDraft={() => {}}
			onForgetDeleted={() => {}}
			search={sessions.search()}
			onSearch={(text) => sessions.search.set(text)}
			onSelect={(identifier) => selected.set(identifier)}
			settledOpen={settledOpen()}
			onSettledOpenChange={(open) => settledOpen.set(open)}
			onSettling={(identifier, settling) =>
				void (settling === "settle" ? sessions.settleSession(identifier) : sessions.bringBackSession(identifier))
			}
			canStartSession={false}
			onNewSession={() => {}}
			onOpenSettings={() => {}}
		/>
	</Window>
));
