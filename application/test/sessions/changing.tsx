import "@jade/icons/lucide.woff2";

import { host, mount, signal } from "nsh";
import { Window } from "nsh/desktop";

import { SessionList } from "../../src/components/organisms/session-list";
import { createFolds } from "../../src/navigation/folds";
import { sessions as data, requests } from "../../src/sessions/fixtures";
import { createSamples } from "../../src/sessions/samples";
import { createSessions } from "../../src/sessions/state";
import { DuringPress } from "./during-press";

const samples = createSamples(data);
const sessions = createSessions(samples);
const selected = signal("runner");
const settledOpen = signal(false);

// The test changes a session in the running window, in the place of a host.
const events = {
	endTurn: (identifier: string) => samples.endTurn(identifier),
	ask: (identifier: string) => samples.ask(identifier, requests.shell[0]),
	remove: (identifier: string) => samples.removeSession(identifier),
};

for (const [name, happen] of Object.entries(events)) host.on<string>(name, happen);

const folds = createFolds();

mount(() => (
	<Window id="main" title="Jade">
		<DuringPress events={events}>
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
				folds={folds}
				onStop={() => {}}
				settledOpen={settledOpen()}
				onSettledOpenChange={(open) => settledOpen.set(open)}
				onSettling={(identifier, settling) =>
					void (settling === "settle" ? sessions.settleSession(identifier) : sessions.bringBackSession(identifier))
				}
				onDelete={() => {}}
				canStartSession={false}
				onNewSession={() => {}}
				onOpenSettings={() => {}}
			/>
		</DuringPress>
	</Window>
));
